const express = require('express');
const {
    jiedianPeizhi,
    quJiedianByJuese,
    quHuanjieMingcheng,
    quJueseMingcheng
} = require('../peizhi/juesePeizhi.js');
const { duquShuju } = require('../gongju/bendiShuju.js');
const { weiShangLianShujuQianming } = require('../gongju/qianmingGongju.js');
const {
    shangLian,
    quSuyuanShijianzhou,
    quSuyuanHuiZong,
    quJiaoyanXiangqing
} = require('../gongju/qukuailianKehu.js');

const luyou = express.Router();

/**
 * GET /api/suyuan/huizong
 * 批次汇总：链上出现过哪些溯源码、各有多少事件
 */
luyou.get('/huizong', async (req, res) => {
    try {
        const huiZong = await quSuyuanHuiZong();
        res.send({
            ...huiZong,
            liebiao: huiZong.liebiao.map((xiang) => ({
                ...xiang,
                huanjieMingcheng: xiang.huanjieLiebiao.map((huanjie) => quHuanjieMingcheng(huanjie))
            }))
        });
    } catch (err) {
        res.status(500).send({ cuowu: `读取链上汇总失败: ${err.message}` });
    }
});

/**
 * POST /api/suyuan/shijian
 * 提交角色流转事件：后端自动签名并路由到对应链节点出块
 * 请求体：{ suyuanMa, shangpinMingcheng?, huanjie, juese, didian?, beizhu? }
 */
luyou.post('/shijian', async (req, res) => {
    const ti = req.body || {};
    const suyuanMa = String(ti.suyuanMa || '').trim();
    const huanjie = String(ti.huanjie || '').trim();
    const juese = String(ti.juese || ti.caozuoJuese || '').trim();

    if (!suyuanMa || !huanjie || !juese) {
        res.status(400).send({ cuowu: '溯源码、流转环节、操作角色为必填项' });
        return;
    }

    const mubiaoJiedian = quJiedianByJuese(juese);
    if (!mubiaoJiedian) {
        res.status(400).send({ cuowu: `未知角色: ${juese}` });
        return;
    }

    // 环节必须属于该角色的职责范围，防止供应商节点写入海关放行之类的越权事件
    if (!mubiaoJiedian.yunxuHuanjie.includes(huanjie)) {
        res.status(400).send({
            cuowu: `${mubiaoJiedian.mingcheng} 不允许写入环节「${quHuanjieMingcheng(huanjie)}」`
        });
        return;
    }

    // 商品名称优先取表单，其次回落到商品台账
    let shangpinMingcheng = String(ti.shangpinMingcheng || '').trim();
    if (!shangpinMingcheng) {
        const shangpinLiebiao = duquShuju('shangpin.json', []);
        const shangpin = shangpinLiebiao.find((xiang) => xiang.suyuanMa === suyuanMa);
        shangpinMingcheng = shangpin ? shangpin.shangpinMingcheng : '';
    }

    // 上链数据保持精简：业务字段 + 签名，与区块浏览器的展示字段一一对应
    const shangLianShuju = {
        suyuanMa,
        shangpinMingcheng,
        huanjie,
        caozuoJuese: juese,
        didian: String(ti.didian || '').trim() || mubiaoJiedian.morenDidian
    };
    const beizhu = String(ti.beizhu || '').trim();
    if (beizhu) {
        shangLianShuju.beizhu = beizhu;
    }

    // 后端对业务数据做 Ed25519 签名，签名值写入 qianming 字段一并上链，便于事后核验
    shangLianShuju.qianming = weiShangLianShujuQianming(shangLianShuju, juese);

    try {
        const xinQukuai = await shangLian(mubiaoJiedian, shangLianShuju);
        console.log('+-+-+-+-+-+-+-+-+', `[${juese}] 流转事件已上链，区块 #${xinQukuai.index}`);
        res.send({
            xiaoxi: '流转事件已上链',
            jiedian: juese,
            jiedianMingcheng: mubiaoJiedian.mingcheng,
            huanjieMingcheng: quHuanjieMingcheng(huanjie),
            qukuai: xinQukuai,
            qianming: shangLianShuju.qianming
        });
    } catch (err) {
        res.status(500).send({ cuowu: `上链失败: ${err.message}，请确认区块链节点是否已启动` });
    }
});

/**
 * GET /api/suyuan/:suyuanMa
 * 溯源详情：链上时间轴 + 商品档案 + 单证存证 + 链完整性校验
 */
luyou.get('/:suyuanMa', async (req, res) => {
    const suyuanMa = String(req.params.suyuanMa || '').trim();
    try {
        const { laiyuanJuese, shijianzhou, zongQukuai } = await quSuyuanShijianzhou(suyuanMa);
        const shangpinLiebiao = duquShuju('shangpin.json', []);
        const shangpin = shangpinLiebiao.find((xiang) => xiang.suyuanMa === suyuanMa) || null;
        const danzhengLiebiao = duquShuju('danzheng.json', [])
            .filter((xiang) => xiang.suyuanMa === suyuanMa);

        // 抽查数据来源节点做链完整性校验，作为详情页的可信度展示
        let lianJiaoyan = { valid: false, blockCount: 0, xiaoxi: '节点不可用' };
        try {
            const jiedian = quJiedianByJuese(laiyuanJuese) || jiedianPeizhi[0];
            const jiaoyan = await quJiaoyanXiangqing(jiedian);
            lianJiaoyan = {
                valid: jiaoyan.valid,
                blockCount: jiaoyan.blockCount,
                xiaoxi: jiaoyan.valid ? '链完整性校验通过' : '链完整性校验异常'
            };
        } catch (err) {
            lianJiaoyan.xiaoxi = `链校验失败: ${err.message}`;
        }

        res.send({
            suyuanMa,
            shangpinMingcheng: shijianzhou.length ? shijianzhou[0].shangpinMingcheng : (shangpin ? shangpin.shangpinMingcheng : ''),
            laiyuanJuese,
            zongQukuai,
            lianJiaoyan,
            shangpin,
            danzheng: danzhengLiebiao,
            shijianzhou
        });
    } catch (err) {
        res.status(500).send({ cuowu: `溯源查询失败: ${err.message}` });
    }
});

module.exports = luyou;
