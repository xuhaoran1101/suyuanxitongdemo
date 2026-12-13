const { jiedianPeizhi, quJueseMingcheng, quHuanjieMingcheng } = require('../peizhi/juesePeizhi.js');

/**
 * 区块链节点客户端：后端通过 HTTP 与三个区块链节点通信
 * 只做「调用 + 归一化」，业务判断留给路由层
 */
const QINGQIU_CHAOSHI = 3000;

/**
 * 统一请求封装：超时、错误信息归一化
 */
async function qingqiu(url, options = {}) {
    const xiangying = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(QINGQIU_CHAOSHI)
    });
    const wenben = await xiangying.text();
    let shuju = null;
    try {
        shuju = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        shuju = { raw: wenben };
    }
    if (!xiangying.ok) {
        const cuowu = new Error((shuju && (shuju.error || shuju.message)) || `节点返回 HTTP ${xiangying.status}`);
        cuowu.status = xiangying.status;
        throw cuowu;
    }
    return shuju;
}

/**
 * 读取某个节点的链校验详情
 */
async function quJiaoyanXiangqing(jiedian) {
    return qingqiu(`${jiedian.api}/validate`);
}

/**
 * 读取单个节点的概要信息（块高、最新哈希、邻居数、链是否正常）
 * 链校验不通过时，额外定位首个异常区块与原因，供前端卡片展示
 */
async function quJiedianXinxi(jiedian) {
    try {
        const shuju = await qingqiu(`${jiedian.api}/nodeinfo`);
        const jieguo = {
            bianhao: jiedian.bianhao,
            juese: jiedian.juese,
            mingcheng: jiedian.mingcheng,
            jiedianShuoming: jiedian.jiedianShuoming,
            api: jiedian.api,
            apiPort: shuju.apiPort || jiedian.api.split(':').pop(),
            p2pPort: shuju.p2pPort || jiedian.p2pDuankou,
            p2pDuankou: jiedian.p2pDuankou,
            yanse: jiedian.yanse,
            zaixian: true,
            blockCount: shuju.blockCount,
            latestHash: shuju.latestHash,
            valid: Boolean(shuju.valid),
            peerCount: shuju.peerCount,
            invalidIndex: null,
            jiaoyanYuanyin: '',
            tihuanDingwei: '',
            cuowu: ''
        };

        if (!jieguo.valid) {
            try {
                const jiaoyan = await quJiaoyanXiangqing(jiedian);
                const yichang = (jiaoyan.xiangqing || []).find((xiang) => !xiang.valid);
                if (yichang) {
                    jieguo.invalidIndex = yichang.index;
                    jieguo.jiaoyanYuanyin = `区块 #${yichang.index}：${yichang.yuanyin || '校验失败'}`;
                } else {
                    jieguo.jiaoyanYuanyin = '链校验未通过';
                }
            } catch (err) {
                jieguo.jiaoyanYuanyin = `读取校验详情失败：${err.message}`;
            }
        }
        return jieguo;
    } catch (err) {
        return {
            bianhao: jiedian.bianhao,
            juese: jiedian.juese,
            mingcheng: jiedian.mingcheng,
            jiedianShuoming: jiedian.jiedianShuoming,
            api: jiedian.api,
            apiPort: jiedian.api.split(':').pop(),
            p2pPort: jiedian.p2pDuankou,
            p2pDuankou: jiedian.p2pDuankou,
            yanse: jiedian.yanse,
            zaixian: false,
            blockCount: 0,
            latestHash: '',
            valid: false,
            peerCount: 0,
            invalidIndex: null,
            jiaoyanYuanyin: '',
            tihuanDingwei: '节点离线，无法比对',
            cuowu: err.message
        };
    }
}

/**
 * 批量读取三个节点状态，并给出全网一致性与篡改定位
 */
async function quQuanbuJiedianZhuangtai() {
    const jiedian = await Promise.all(jiedianPeizhi.map((xiang) => quJiedianXinxi(xiang)));
    const zaixian = jiedian.filter((xiang) => xiang.zaixian);
    const zuiGao = zaixian.reduce((zuiduo, xiang) => Math.max(zuiduo, xiang.blockCount || 0), 0);

    // 全网一致：所有在线节点块高与最新哈希完全相同，且各自链校验通过
    const quanwangYizhi = zaixian.length > 0 && zaixian.every((xiang) => xiang.valid
        && xiang.blockCount === zuiGao
        && xiang.latestHash === zaixian[0].latestHash);

    // 篡改定位：找出与最高块高不一致或校验失败的节点
    jiedian.forEach((xiang) => {
        if (!xiang.zaixian) {
            return;
        }
        if (!xiang.valid) {
            xiang.tihuanDingwei = '本节点链校验失败，数据可能被篡改';
        } else if (xiang.blockCount !== zuiGao) {
            xiang.tihuanDingwei = `块高落后 ${zuiGao - xiang.blockCount} 个区块，建议触发同步`;
        } else if (zaixian[0] && xiang.latestHash !== zaixian[0].latestHash) {
            xiang.tihuanDingwei = '最新哈希与其他节点不一致，存在分叉';
        }
    });

    return {
        quanwangYizhi,
        zongKuaiGao: zuiGao,
        zongshu: jiedian.length,
        zaixianShu: zaixian.length,
        jiedian,
        jiedianLiebiao: jiedian
    };
}

/**
 * 读取某个节点的整条链
 */
async function quQukuailian(jiedian) {
    const qukuai = await qingqiu(`${jiedian.api}/blocks`);
    return Array.isArray(qukuai) ? qukuai : [];
}

/**
 * 提交数据到指定节点挖矿上链，返回新区块
 */
async function shangLian(jiedian, data) {
    return qingqiu(`${jiedian.api}/mineBlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
    });
}

/**
 * 触发指定节点向邻居发起整链同步
 */
async function chufaTongbu(jiedian) {
    return qingqiu(`${jiedian.api}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
    });
}

/**
 * 让指定节点连接新的邻居
 */
async function lianjieLinju(jiedian, host, port) {
    return qingqiu(`${jiedian.api}/addPeer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host, port })
    });
}

/**
 * 取网络中最长的一条链（三个节点依次尝试，谁长用谁），并给出数据来源与整链有效性
 * 多个节点块高相同时，取排在后面的节点（自贸港海关）作为数据源，与监管视角一致
 */
async function quZuiChangLian() {
    const jieguo = await Promise.allSettled(jiedianPeizhi.map((jiedian) => quQukuailian(jiedian)));
    let zuichang = { laiyuanJuese: null, laiyuanMingcheng: '', qukuaiLiebiao: [], lianYouxiao: false };
    jieguo.forEach((xiang, suoyin) => {
        if (xiang.status !== 'fulfilled') {
            return;
        }
        if (xiang.value.length >= zuichang.qukuaiLiebiao.length) {
            zuichang = {
                laiyuanJuese: jiedianPeizhi[suoyin].juese,
                laiyuanMingcheng: jiedianPeizhi[suoyin].mingcheng,
                qukuaiLiebiao: xiang.value,
                lianYouxiao: false
            };
        }
    });

    // 对数据来源节点做一次整链校验，作为「整链有效」的依据
    if (zuichang.laiyuanJuese) {
        try {
            const jiaoyan = await quJiaoyanXiangqing(jiedianPeizhi.find((xiang) => xiang.juese === zuichang.laiyuanJuese));
            zuichang.lianYouxiao = Boolean(jiaoyan.valid);
        } catch (err) {
            zuichang.lianYouxiao = false;
        }
    }
    return zuichang;
}

/**
 * 把区块数据归一化成前端时间轴好用的溯源事件
 */
function guifanHuaJilu(qukuai, laiyuanJuese) {
    const shuju = qukuai.data && typeof qukuai.data === 'object' ? qukuai.data : { shuoming: qukuai.data };
    const juese = shuju.caozuoJuese || shuju.juese || '';
    const huanjie = shuju.huanjie || '';
    return {
        index: qukuai.index,
        hash: qukuai.hash,
        previousHash: qukuai.previousHash,
        timestamp: qukuai.timestamp,
        shijian: new Date(qukuai.timestamp).toLocaleString('zh-CN', { hour12: false }),
        nonce: qukuai.nonce,
        suyuanMa: shuju.suyuanMa || '',
        shangpinMingcheng: shuju.shangpinMingcheng || '',
        huanjie,
        huanjieMingcheng: quHuanjieMingcheng(huanjie),
        juese,
        jueseMingcheng: quJueseMingcheng(juese),
        didian: shuju.didian || '',
        beizhu: shuju.beizhu || '',
        danzhengBianhao: shuju.danzhengBianhao || '',
        danzhengHash: shuju.danzhengHash || '',
        qianming: shuju.qianming || '',
        qianmingZhaiyao: shuju.qianmingZhaiyao || '',
        qianmingSuanfa: shuju.qianmingSuanfa || '',
        laiyuanJiedian: laiyuanJuese || '',
        yuanshiShuju: shuju
    };
}

/**
 * 按溯源码聚合全链事件，按区块高度排序（同一 hash 只保留一条）
 */
async function quSuyuanShijianzhou(suyuanMa) {
    const { laiyuanJuese, qukuaiLiebiao } = await quZuiChangLian();
    if (!qukuaiLiebiao.length) {
        return { laiyuanJuese, shijianzhou: [], zongQukuai: 0 };
    }
    const yikanHash = new Set();
    const shijianzhou = [];
    qukuaiLiebiao.forEach((xiang) => {
        const shuju = xiang.data && typeof xiang.data === 'object' ? xiang.data : {};
        if (!shuju.suyuanMa || (suyuanMa && shuju.suyuanMa !== suyuanMa)) {
            return;
        }
        if (yikanHash.has(xiang.hash)) {
            return;
        }
        yikanHash.add(xiang.hash);
        shijianzhou.push(guifanHuaJilu(xiang, laiyuanJuese));
    });
    shijianzhou.sort((a, b) => a.index - b.index);
    return { laiyuanJuese, shijianzhou, zongQukuai: qukuaiLiebiao.length };
}

/**
 * 汇总所有溯源码及其事件数量，用于批次下拉与列表
 */
async function quSuyuanHuiZong() {
    const { laiyuanJuese, shijianzhou, zongQukuai } = await quSuyuanShijianzhou('');
    const huiZong = new Map();
    shijianzhou.forEach((xiang) => {
        if (!huiZong.has(xiang.suyuanMa)) {
            huiZong.set(xiang.suyuanMa, {
                suyuanMa: xiang.suyuanMa,
                shangpinMingcheng: xiang.shangpinMingcheng,
                shijianShu: 0,
                huanjieLiebiao: [],
                zuixinShijian: xiang.shijian,
                zuixinHash: xiang.hash
            });
        }
        const xiangmu = huiZong.get(xiang.suyuanMa);
        xiangmu.shijianShu += 1;
        xiangmu.huanjieLiebiao.push(xiang.huanjie);
        xiangmu.zuixinShijian = xiang.shijian;
        xiangmu.zuixinHash = xiang.hash;
    });
    return {
        laiyuanJuese,
        zongQukuai,
        liebiao: Array.from(huiZong.values()).sort((a, b) => (a.suyuanMa > b.suyuanMa ? 1 : -1))
    };
}

module.exports = {
    qingqiu,
    quJiedianXinxi,
    quQuanbuJiedianZhuangtai,
    quQukuailian,
    quJiaoyanXiangqing,
    shangLian,
    chufaTongbu,
    lianjieLinju,
    quZuiChangLian,
    guifanHuaJilu,
    quSuyuanShijianzhou,
    quSuyuanHuiZong
};
