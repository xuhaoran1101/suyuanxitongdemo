const express = require('express');
const { jiedianPeizhi, quJiedianByJuese } = require('../peizhi/juesePeizhi.js');
const { duquShuju } = require('../gongju/bendiShuju.js');
const {
    quQuanbuJiedianZhuangtai,
    quZuiChangLian,
    quJiaoyanXiangqing,
    chufaTongbu,
    lianjieLinju,
    quSuyuanHuiZong
} = require('../gongju/qukuailianKehu.js');

const luyou = express.Router();

/**
 * GET /api/jiedian/zhuangtai
 * 三个区块链节点实时状态 + 全网一致性 + 篡改定位
 */
luyou.get('/zhuangtai', async (req, res) => {
    try {
        const zhuangtai = await quQuanbuJiedianZhuangtai();
        res.send(zhuangtai);
    } catch (err) {
        res.status(500).send({ cuowu: `读取节点状态失败: ${err.message}` });
    }
});

/**
 * GET /api/jiedian/qukuai
 * 区块链账本：取全网最长链，供前端浏览器展示
 */
luyou.get('/qukuai', async (req, res) => {
    try {
        const { laiyuanJuese, laiyuanMingcheng, qukuaiLiebiao, lianYouxiao } = await quZuiChangLian();
        res.send({
            laiyuanJuese,
            laiyuanMingcheng,
            lianYouxiao,
            zongshu: qukuaiLiebiao.length,
            qukuaiLiebiao
        });
    } catch (err) {
        res.status(500).send({ cuowu: `读取账本失败: ${err.message}` });
    }
});

/**
 * POST /api/jiedian/tongbu/:juese
 * 一键触发指定角色节点向邻居同步恢复
 */
luyou.post('/tongbu/:juese', async (req, res) => {
    const jiedian = quJiedianByJuese(req.params.juese);
    if (!jiedian) {
        res.status(400).send({ cuowu: `未知角色: ${req.params.juese}` });
        return;
    }
    try {
        await chufaTongbu(jiedian);
        res.send({
            juese: jiedian.juese,
            xiaoxi: `${jiedian.mingcheng} 已向邻居节点发起同步请求，稍后刷新即可看到块高对齐`
        });
    } catch (err) {
        res.status(400).send({ cuowu: `同步失败: ${err.message}` });
    }
});

/**
 * GET /api/jiedian/jiaoyan
 * 逐节点做链完整性校验
 */
luyou.get('/jiaoyan', async (req, res) => {
    const jieguo = await Promise.all(jiedianPeizhi.map(async (jiedian) => {
        try {
            const jiaoyan = await quJiaoyanXiangqing(jiedian);
            return {
                juese: jiedian.juese,
                mingcheng: jiedian.mingcheng,
                zaixian: true,
                valid: jiaoyan.valid,
                blockCount: jiaoyan.blockCount,
                latestIndex: jiaoyan.latestIndex,
                latestHash: jiaoyan.latestHash,
                xiangqing: jiaoyan.xiangqing || []
            };
        } catch (err) {
            return {
                juese: jiedian.juese,
                mingcheng: jiedian.mingcheng,
                zaixian: false,
                valid: false,
                cuowu: err.message
            };
        }
    }));
    res.send({
        quanbuZhengchang: jieguo.every((xiang) => xiang.zaixian && xiang.valid),
        jiedian: jieguo
    });
});

/**
 * POST /api/jiedian/lianjie  { juese, host, port }
 * 让指定节点连接新的邻居节点（演示 P2P 组网）
 */
luyou.post('/lianjie', async (req, res) => {
    const ti = req.body || {};
    const jiedian = quJiedianByJuese(ti.juese) || jiedianPeizhi[0];
    try {
        const jieguo = await lianjieLinju(jiedian, ti.host || '127.0.0.1', Number(ti.port));
        res.send({ xiaoxi: jieguo.message || '已发起连接', juese: jiedian.juese });
    } catch (err) {
        res.status(400).send({ cuowu: `连接失败: ${err.message}` });
    }
});

/**
 * GET /api/jiedian/gaikuang
 * 总览数据：节点在线数、块高、批次、商品与单证数量
 */
luyou.get('/gaikuang', async (req, res) => {
    const zhuangtai = await quQuanbuJiedianZhuangtai();
    const huiZong = await quSuyuanHuiZong();
    const shangpin = duquShuju('shangpin.json', []);
    const danzheng = duquShuju('danzheng.json', []);

    res.send({
        jiedianZongshu: zhuangtai.zongshu,
        zaixianJiedian: zhuangtai.zaixianShu,
        zuiGaoKuaiGao: zhuangtai.zongKuaiGao,
        quanwangYizhi: zhuangtai.quanwangYizhi,
        suyuanPici: huiZong.liebiao.length,
        lianShangJilu: huiZong.zongQukuai,
        shangpinShu: Array.isArray(shangpin) ? shangpin.length : 0,
        danzhengShu: Array.isArray(danzheng) ? danzheng.length : 0,
        jiedian: zhuangtai.jiedian
    });
});

module.exports = luyou;
