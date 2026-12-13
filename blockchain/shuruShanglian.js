const readline = require('readline');

/**
 * 自贸港溯源链：交互式录入并上链工具
 * 依赖三个已启动的节点：
 *   gongyingshang -> 3001
 *   wuliu         -> 3002
 *   haiguan       -> 3003
 */
const jiedianPeizhi = [
    { bianhao: 1, juese: 'gongyingshang', mingcheng: '海外供应商', api: 'http://127.0.0.1:3001', morenHuanjie: 'chuchang_beian', morenDidian: '墨尔本工厂' },
    { bianhao: 2, juese: 'wuliu', mingcheng: '保税物流仓', api: 'http://127.0.0.1:3002', morenHuanjie: 'baoshui_ruku', morenDidian: '海口自贸港保税仓' },
    { bianhao: 3, juese: 'haiguan', mingcheng: '自贸港海关', api: 'http://127.0.0.1:3003', morenHuanjie: 'haiguan_fangxing', morenDidian: '海口综合保税区查验场' }
];

const morenSuyuanMa = 'FTP-2026-0001';
const morenShangpin = '澳洲进口成人奶粉';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

// 已读入但尚未被消费的输入行（兼容一次性粘贴多行 / 管道输入的场景）
const huanchongHang = [];
let dengdaiHang = null;
let shuruLiuYiGuanbi = false;

rl.on('line', (hang) => {
    if (dengdaiHang) {
        const huiDiao = dengdaiHang;
        dengdaiHang = null;
        huiDiao(hang);
    } else {
        huanchongHang.push(hang);
    }
});

// 输入流结束时，释放所有等待中的提问，避免进程挂起
rl.on('close', () => {
    shuruLiuYiGuanbi = true;
    if (dengdaiHang) {
        const huiDiao = dengdaiHang;
        dengdaiHang = null;
        huiDiao(null);
    }
});

/**
 * 取一行输入：优先从缓冲区取，没有则等待用户敲回车
 */
function duYiHang() {
    if (huanchongHang.length > 0) {
        return Promise.resolve(huanchongHang.shift());
    }
    return new Promise((jiejue) => {
        dengdaiHang = jiejue;
    });
}

/**
 * 提问并取回用户输入，直接回车时使用默认值
 */
async function tiWen(wenti, morenZhi) {
    let tishi;
    if (wenti.includes('默认')) {
        tishi = `${wenti}: `;   // 提示语里已写明默认值，不再重复拼接
    } else if (morenZhi === undefined || morenZhi === '') {
        tishi = `${wenti}: `;
    } else {
        tishi = `${wenti}（默认 ${morenZhi}）: `;
    }
    process.stdout.write(tishi);
    const hang = await duYiHang();
    if (hang === null) {
        return morenZhi === undefined ? '' : morenZhi;
    }
    const zhi = (hang || '').trim();
    return zhi === '' ? (morenZhi === undefined ? '' : morenZhi) : zhi;
}

function dayinBiaoti() {
    console.log('');
    console.log('================================');
    console.log('[1] 录入溯源信息并挖矿上链');
    console.log('[2] 查看 3 个节点状态与校验结果');
    console.log('[3] 触发指定节点同步恢复 (/sync)');
    console.log('[0] 退出');
}

/**
 * 读取单个节点状态，超时或失败视为离线
 */
async function quJiedianZhuangtai(jiedian) {
    try {
        const xiangying = await fetch(`${jiedian.api}/nodeinfo`, { signal: AbortSignal.timeout(2000) });
        if (!xiangying.ok) {
            throw new Error(`HTTP ${xiangying.status}`);
        }
        const shuju = await xiangying.json();
        return { ...jiedian, zaixian: true, shuju };
    } catch (err) {
        return { ...jiedian, zaixian: false, cuowu: err.message };
    }
}

/**
 * 录入溯源信息并提交到指定节点挖矿上链
 */
async function luruBingShangLian() {
    console.log('');
    console.log('---------- 请选择目标节点 ----------');
    jiedianPeizhi.forEach((jiedian) => {
        console.log(`[${jiedian.bianhao}] ${jiedian.juese}（${jiedian.mingcheng} - ${jiedian.api.split(':').pop()}）`);
    });

    const bianhaoShuru = await tiWen('请输入节点编号', '1');
    const mubiaoJiedian = jiedianPeizhi.find((jiedian) => String(jiedian.bianhao) === String(bianhaoShuru)) || jiedianPeizhi[0];

    const suyuanMa = await tiWen('请输入溯源码 suyuanMa', morenSuyuanMa);
    const shangpinMingcheng = await tiWen('请输入商品名称 shangpinMingcheng', morenShangpin);
    const huanjie = await tiWen('请输入流转环节 huanjie', mubiaoJiedian.morenHuanjie);
    const didian = await tiWen('请输入操作地点 didian', mubiaoJiedian.morenDidian);

    const qingqiuTi = {
        data: {
            suyuanMa,
            shangpinMingcheng,
            huanjie,
            caozuoJuese: mubiaoJiedian.juese,
            didian
        }
    };

    console.log('');
    console.log('+-+-+-+-+-+-+-+-+', `即将发送到 ${mubiaoJiedian.api}/mineBlock 的数据：`);
    console.log(JSON.stringify(qingqiuTi, null, 2));
    console.log('');

    const queren = await tiWen('确认提交上链吗？(Y/n，默认 Y)', 'y');
    if (String(queren).toLowerCase() === 'n') {
        console.log('已取消本次录入');
        return;
    }

    try {
        const xiangying = await fetch(`${mubiaoJiedian.api}/mineBlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(qingqiuTi),
            signal: AbortSignal.timeout(8000)
        });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            throw new Error(jieguo.error || `HTTP ${xiangying.status}`);
        }
        console.log(`+++++++++++ 上链成功！区块 #${jieguo.index}, hash: ${jieguo.hash}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', `上链失败：${err.message}`);
        console.log('请确认该节点是否已启动：cd blockchain && npm run node:' + mubiaoJiedian.juese);
    }
}

/**
 * 巡检三个节点：在线状态、块高、邻居数、链校验结果
 */
async function chakanJiedianZhuangtai() {
    console.log('');
    console.log('*-*-*-*-*-*-*-*-*-* 3 个港口节点状态巡检 ----');
    const quanbu = await Promise.all(jiedianPeizhi.map((jiedian) => quJiedianZhuangtai(jiedian)));
    quanbu.forEach((jiedian) => {
        if (jiedian.zaixian) {
            const { juese, blockCount, latestHash, valid, peerCount } = jiedian.shuju;
            const zhuangtai = valid ? '正常' : '异常';
            console.log(`[${juese} - ${jiedian.api}] 在线 | 块高: ${blockCount} | 邻居数: ${peerCount} | 状态: ${zhuangtai} | 最新哈希: ${latestHash}`);
        } else {
            console.log(`[${jiedian.juese} - ${jiedian.api}] 离线 | ${jiedian.cuowu}`);
        }
    });
    console.log('');
}

/**
 * 触发指定节点向邻居发起整链同步
 */
async function chufaTongbu() {
    console.log('');
    console.log('---------- 请选择要同步的节点 ----------');
    jiedianPeizhi.forEach((jiedian) => {
        console.log(`[${jiedian.bianhao}] ${jiedian.juese}（${jiedian.mingcheng} - ${jiedian.api.split(':').pop()}）`);
    });
    const bianhaoShuru = await tiWen('请输入节点编号', '1');
    const mubiaoJiedian = jiedianPeizhi.find((jiedian) => String(jiedian.bianhao) === String(bianhaoShuru)) || jiedianPeizhi[0];

    try {
        const xiangying = await fetch(`${mubiaoJiedian.api}/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
            signal: AbortSignal.timeout(5000)
        });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            throw new Error(jieguo.error || `HTTP ${xiangying.status}`);
        }
        console.log(`+++++++++++ ${mubiaoJiedian.juese}：${jieguo.message}`);
        console.log('稍等 1 秒后可用 [2] 查看各节点块高是否已对齐');
    } catch (err) {
        console.log('=-=-=-=-=-=', `同步失败：${err.message}`);
    }
}

/**
 * 主循环
 */
async function zhunChengXu() {
    console.log('');
    console.log('+-+-+-+-+-+-+-+-+ 自贸港溯源链交互录入工具已启动');

    let jixu = true;
    while (jixu) {
        if (shuruLiuYiGuanbi && huanchongHang.length === 0) {
            break; // 输入流已结束（例如管道输入读完），直接退出
        }
        dayinBiaoti();
        const xuanze = await tiWen('请选择操作', '1');
        switch (String(xuanze)) {
            case '1':
                await luruBingShangLian();
                break;
            case '2':
                await chakanJiedianZhuangtai();
                break;
            case '3':
                await chufaTongbu();
                break;
            case '0':
                jixu = false;
                console.log('已退出录入工具');
                break;
            default:
                console.log('输入有误，请输入 0 / 1 / 2 / 3');
        }
    }
    rl.close();
}

zhunChengXu().catch((err) => {
    console.log('=-=-=-=-=-=', '工具运行异常:', err.message);
    rl.close();
});
