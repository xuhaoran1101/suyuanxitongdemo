const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const {
    duquShuju,
    baocunShuju,
    shengchengBianhao,
    CHUANJIAN_MULU,
    querenMuluCunzai
} = require('../gongju/bendiShuju.js');
const { qianming, yanzhengQianming, jisuanWenjianZhaiyao, weiShangLianShujuQianming } = require('../gongju/qianmingGongju.js');
const { quJiedianByJuese, jiedianPeizhi, danzhengLeixing } = require('../peizhi/juesePeizhi.js');
const { shangLian, quZuiChangLian } = require('../gongju/qukuailianKehu.js');

const luyou = express.Router();
const WENJIAN = 'danzheng.json';

querenMuluCunzai(CHUANJIAN_MULU);

// multer 存储配置：文件名加时间戳前缀，避免同名覆盖
const cunchuQi = multer.diskStorage({
    destination: (req, file, huiDiao) => {
        querenMuluCunzai(CHUANJIAN_MULU);
        huiDiao(null, CHUANJIAN_MULU);
    },
    filename: (req, file, huiDiao) => {
        // multer 默认按 latin1 解析文件名，这里转回 utf8，中文名才不会乱码
        const yuanshiMing = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const anquanMing = yuanshiMing.replace(/[\\/:*?"<>|]/g, '_');
        huiDiao(null, `${Date.now()}-${anquanMing}`);
    }
});

const shangchuan = multer({
    storage: cunchuQi,
    limits: { fileSize: 20 * 1024 * 1024 } // 单证最大 20MB
});

function duquDanzheng() {
    const liebiao = duquShuju(WENJIAN, []);
    return Array.isArray(liebiao) ? liebiao : [];
}

/**
 * 把单证记录提交上链，返回上链结果（失败不抛出，由调用方决定提示）
 */
async function danzhengShangLian(jilu) {
    const jiedian = quJiedianByJuese(jilu.juese) || jiedianPeizhi[1];
    const shangLianShuju = {
        suyuanMa: jilu.suyuanMa,
        shangpinMingcheng: jilu.shangpinMingcheng || '',
        huanjie: 'danzheng_cunzheng',
        caozuoJuese: jilu.juese,
        didian: jilu.didian,
        danzhengBianhao: jilu.danzhengBianhao,
        danzhengHash: jilu.danzhengHash
    };
    // 单证指纹随数据一起做 Ed25519 签名，签名值写入 qianming 字段上链
    shangLianShuju.qianming = weiShangLianShujuQianming(shangLianShuju, jilu.juese);
    const qukuai = await shangLian(jiedian, shangLianShuju);
    return {
        index: qukuai.index,
        hash: qukuai.hash,
        jiedian: jiedian.juese,
        shijian: new Date().toLocaleString('zh-CN', { hour12: false })
    };
}

/**
 * GET /api/danzheng/leixing
 * 返回可选的单证类型
 */
luyou.get('/leixing', (req, res) => {
    res.send({ shuju: Object.entries(danzhengLeixing).map(([bianma, mingcheng]) => ({ bianma, mingcheng })) });
});

/**
 * GET /api/danzheng?suyuanMa=
 * 链下已存证的单证列表
 */
luyou.get('/', (req, res) => {
    const suyuanMa = String(req.query.suyuanMa || '').trim();
    let shuju = duquDanzheng();
    if (suyuanMa) {
        shuju = shuju.filter((xiang) => xiang.suyuanMa === suyuanMa);
    }
    res.send({
        zongshu: shuju.length,
        shuju: shuju.map((xiang) => ({
            ...xiang,
            danzhengLeixingMingcheng: danzhengLeixing[xiang.danzhengLeixing] || xiang.danzhengLeixing
        }))
    });
});

/**
 * POST /api/danzheng/shangchuan
 * 上传电子单证原件：落盘 -> 生成 SHA-256 指纹 -> 签名 -> 上链存证 -> 记录入库
 * 表单字段：wenjian（必填），suyuanMa / danzhengLeixing / danzhengMingcheng / juese / didian（可选）
 */
luyou.post('/shangchuan', shangchuan.single('wenjian'), async (req, res) => {
    if (!req.file) {
        res.status(400).send({ cuowu: '请选择要上传的单证文件（字段名 wenjian）' });
        return;
    }
    const ti = req.body || {};
    const suyuanMa = String(ti.suyuanMa || '').trim();
    const jiedian = quJiedianByJuese(ti.juese) || jiedianPeizhi[1];
    const shangpinLiebiao = duquShuju('shangpin.json', []);
    const shangpin = shangpinLiebiao.find((xiang) => xiang.suyuanMa === suyuanMa);

    // 1. 计算文件指纹并做数字签名（防止原件被替换）
    const danzhengHash = jisuanWenjianZhaiyao(req.file.path);
    const yuanshiMing = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const qianmingXinxi = qianming({
        suyuanMa,
        wenjianMing: req.file.filename,
        danzhengHash
    }, jiedian.juese);

    const jilu = {
        id: shengchengBianhao('DZ'),
        danzhengBianhao: '',
        suyuanMa,
        shangpinMingcheng: shangpin ? shangpin.shangpinMingcheng : String(ti.shangpinMingcheng || ''),
        danzhengLeixing: String(ti.danzhengLeixing || 'qita'),
        danzhengMingcheng: String(ti.danzhengMingcheng || yuanshiMing),
        juese: jiedian.juese,
        didian: String(ti.didian || jiedian.morenDidian),
        yuanshiMing,
        wenjianMing: req.file.filename,
        wenjianDaxiao: req.file.size,
        danzhengHash,
        wenjianZhaiyao: danzhengHash,
        qianming: qianmingXinxi,
        chuangjianShijian: new Date().toLocaleString('zh-CN', { hour12: false }),
        shangLian: null
    };
    jilu.danzhengBianhao = jilu.id;

    // 2. 上链存证（未填溯源码时仅做链下存证，不上链）
    if (suyuanMa) {
        try {
            jilu.shangLian = await danzhengShangLian(jilu);
        } catch (err) {
            jilu.shangLian = { cuowu: `上链失败: ${err.message}` };
        }
    }

    const liebiao = duquDanzheng();
    liebiao.unshift(jilu);
    baocunShuju(WENJIAN, liebiao);
    console.log('+++++++++++', '单证存证上传成功，SHA-256:', danzhengHash);

    res.send({
        xiaoxi: jilu.shangLian && jilu.shangLian.hash
            ? '单证已上传并完成上链存证'
            : (suyuanMa ? '单证已上传，但上链未成功，可稍后补上链' : '单证已上传（未填溯源码，仅链下存证）'),
        shuju: jilu
    });
});

/**
 * POST /api/danzheng/heyan
 * 上传原件与链上指纹对比验真：重新计算文件指纹，再到链上找对应存证区块
 * 表单字段：wenjian（必填），suyuanMa（可选，用于缩小比对范围）
 */
luyou.post('/heyan', shangchuan.single('wenjian'), async (req, res) => {
    if (!req.file) {
        res.status(400).send({ cuowu: '请选择要核验的单证文件（字段名 wenjian）' });
        return;
    }
    const suyuanMa = String((req.body || {}).suyuanMa || '').trim();
    const dangqianHash = jisuanWenjianZhaiyao(req.file.path);
    const yuanshiMing = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    // 核验用的临时文件不长期保留，避免 uploads 目录堆积
    fs.unlink(req.file.path, () => {});

    try {
        const { qukuaiLiebiao, laiyuanJuese } = await quZuiChangLian();
        const pipeiQukuai = qukuaiLiebiao.find((xiang) => {
            const shuju = xiang.data && typeof xiang.data === 'object' ? xiang.data : {};
            if (shuju.danzhengHash !== dangqianHash) {
                return false;
            }
            return suyuanMa ? shuju.suyuanMa === suyuanMa : true;
        });

        if (pipeiQukuai) {
            const shuju = pipeiQukuai.data;
            res.send({
                shuju: {
                    yizhi: true,
                    dangqianHash,
                    lianShangHash: shuju.danzhengHash,
                    suyuanMa: shuju.suyuanMa || suyuanMa,
                    danzhengBianhao: shuju.danzhengBianhao || '',
                    qukuaiIndex: pipeiQukuai.index,
                    qukuaiHash: pipeiQukuai.hash,
                    laiyuanJuese,
                    xiaoxi: '原件指纹与链上存证一致，文件未被篡改'
                }
            });
            return;
        }

        res.send({
            shuju: {
                yizhi: false,
                dangqianHash,
                lianShangHash: '',
                suyuanMa,
                danzhengBianhao: '',
                qukuaiIndex: null,
                qukuaiHash: '',
                laiyuanJuese,
                xiaoxi: suyuanMa
                    ? `链上未找到该溯源码下指纹为 ${dangqianHash.slice(0, 12)}... 的存证记录`
                    : '全链未找到与该文件指纹一致的存证记录'
            }
        });
    } catch (err) {
        res.status(500).send({ cuowu: `核验失败: ${err.message}，请确认区块链节点是否已启动` });
    }
});

/**
 * POST /api/danzheng/shanglian/:bianhao
 * 单证上链失败后的补录上链
 */
luyou.post('/shanglian/:bianhao', async (req, res) => {
    const liebiao = duquDanzheng();
    const jilu = liebiao.find((xiang) => xiang.danzhengBianhao === req.params.bianhao || xiang.id === req.params.bianhao);
    if (!jilu) {
        res.status(404).send({ cuowu: `单证 ${req.params.bianhao} 不存在` });
        return;
    }
    if (jilu.shangLian && jilu.shangLian.hash) {
        res.send({ xiaoxi: '该单证已完成上链，无需重复操作', shuju: jilu });
        return;
    }
    if (!jilu.suyuanMa) {
        res.status(400).send({ cuowu: '该单证未关联溯源码，无法上链存证' });
        return;
    }
    try {
        jilu.shangLian = await danzhengShangLian(jilu);
        baocunShuju(WENJIAN, liebiao);
        res.send({ xiaoxi: '单证补上链成功', shuju: jilu });
    } catch (err) {
        res.status(500).send({ cuowu: `上链失败: ${err.message}` });
    }
});

/**
 * GET /api/danzheng/yanzheng/:bianhao
 * 校验本地单证原件是否被篡改：重新计算指纹 + 验证签名
 */
luyou.get('/yanzheng/:bianhao', (req, res) => {
    const jilu = duquDanzheng().find((xiang) => xiang.danzhengBianhao === req.params.bianhao || xiang.id === req.params.bianhao);
    if (!jilu) {
        res.status(404).send({ cuowu: `单证 ${req.params.bianhao} 不存在` });
        return;
    }
    const wenjianLujing = path.join(CHUANJIAN_MULU, jilu.wenjianMing);
    if (!fs.existsSync(wenjianLujing)) {
        res.send({ shuju: { cunzai: false, yizhi: false, xiaoxi: '原件文件丢失，无法核验' } });
        return;
    }
    const dangqianHash = jisuanWenjianZhaiyao(wenjianLujing);
    const qianmingJieguo = yanzhengQianming({
        suyuanMa: jilu.suyuanMa,
        wenjianMing: jilu.wenjianMing,
        danzhengHash: dangqianHash
    }, jilu.qianming);

    res.send({
        shuju: {
            cunzai: true,
            yizhi: dangqianHash === jilu.danzhengHash && qianmingJieguo.valid,
            dangqianHash,
            lianShangHash: jilu.danzhengHash,
            qianmingYouxiao: qianmingJieguo.valid,
            xiaoxi: dangqianHash === jilu.danzhengHash ? qianmingJieguo.yuanyin : '文件指纹与存证不一致，原件可能已被篡改',
            shangLian: jilu.shangLian
        }
    });
});

/**
 * GET /api/danzheng/xiazai/:bianhao
 * 下载单证原件
 */
luyou.get('/xiazai/:bianhao', (req, res) => {
    const jilu = duquDanzheng().find((xiang) => xiang.danzhengBianhao === req.params.bianhao || xiang.id === req.params.bianhao);
    if (!jilu) {
        res.status(404).send({ cuowu: `单证 ${req.params.bianhao} 不存在` });
        return;
    }
    const wenjianLujing = path.join(CHUANJIAN_MULU, jilu.wenjianMing);
    if (!fs.existsSync(wenjianLujing)) {
        res.status(404).send({ cuowu: '原件文件不存在' });
        return;
    }
    res.download(wenjianLujing, jilu.yuanshiMing);
});

module.exports = luyou;
