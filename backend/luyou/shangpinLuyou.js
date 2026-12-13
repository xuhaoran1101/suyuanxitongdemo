const express = require('express');
const { duquShuju, baocunShuju, shengchengBianhao } = require('../gongju/bendiShuju.js');
const { weiShangLianShujuQianming } = require('../gongju/qianmingGongju.js');
const { quJiedianByJuese, jiedianPeizhi } = require('../peizhi/juesePeizhi.js');
const { shangLian } = require('../gongju/qukuailianKehu.js');

const luyou = express.Router();
const WENJIAN = 'shangpin.json';

/**
 * 读取商品台账
 */
function duquShangpin() {
    const liebiao = duquShuju(WENJIAN, []);
    return Array.isArray(liebiao) ? liebiao : [];
}

/**
 * GET /api/shangpin?suyuanMa=FTP-2026-0001
 * 商品批次档案列表，支持按溯源码关键词筛选
 */
luyou.get('/', (req, res) => {
    const suyuanMa = String(req.query.suyuanMa || '').trim();
    let shuju = duquShangpin();
    if (suyuanMa) {
        shuju = shuju.filter((xiang) => xiang.suyuanMa.includes(suyuanMa));
    }
    res.send({ zongshu: shuju.length, shuju });
});

/**
 * GET /api/shangpin/:suyuanMa
 */
luyou.get('/:suyuanMa', (req, res) => {
    const shangpin = duquShangpin().find((xiang) => xiang.suyuanMa === req.params.suyuanMa);
    if (!shangpin) {
        res.status(404).send({ cuowu: `商品 ${req.params.suyuanMa} 不存在` });
        return;
    }
    res.send({ shuju: shangpin });
});

/**
 * POST /api/shangpin
 * 登记新的跨境商品批次档案，默认同步把「商品建档」事件写入区块链
 */
luyou.post('/', async (req, res) => {
    const ti = req.body || {};
    const shangpinMingcheng = String(ti.shangpinMingcheng || '').trim();
    if (!shangpinMingcheng) {
        res.status(400).send({ cuowu: '商品名称为必填项' });
        return;
    }

    const liebiao = duquShangpin();
    const suyuanMa = String(ti.suyuanMa || '').trim() || shengchengBianhao('FTP');
    if (liebiao.some((xiang) => xiang.suyuanMa === suyuanMa)) {
        res.status(400).send({ cuowu: `溯源码 ${suyuanMa} 已存在，请更换` });
        return;
    }

    const jiedian = quJiedianByJuese(ti.juese) || jiedianPeizhi[0];
    const shangpin = {
        suyuanMa,
        shangpinMingcheng,
        pinpai: String(ti.pinpai || '').trim(),
        guige: String(ti.guige || '').trim(),
        yuanchandi: String(ti.yuanchandi || '澳大利亚').trim(),
        shengchanRiqi: String(ti.shengchanRiqi || '').trim(),
        baozhiqi: String(ti.baozhiqi || '').trim(),
        gongyingshang: String(ti.gongyingshang || jiedian.mingcheng).trim(),
        beizhu: String(ti.beizhu || '').trim(),
        juese: jiedian.juese,
        chuangjianShijian: new Date().toLocaleString('zh-CN', { hour12: false }),
        zhuangtai: '已建档'
    };

    // 建档即上链：让溯源码从第一笔记录开始就可查询
    let shangLianJieguo = null;
    if (ti.shangLian !== false) {
        try {
            const shangLianShuju = {
                suyuanMa,
                shangpinMingcheng,
                huanjie: 'shangpin_dengji',
                caozuoJuese: jiedian.juese,
                didian: jiedian.morenDidian
            };
            shangLianShuju.qianming = weiShangLianShujuQianming(shangLianShuju, jiedian.juese);
            const qukuai = await shangLian(jiedian, shangLianShuju);
            shangLianJieguo = { success: true, index: qukuai.index, hash: qukuai.hash, jiedian: jiedian.juese };
            shangpin.zhuangtai = '已上链';
            shangpin.shangLianHash = qukuai.hash;
        } catch (err) {
            shangLianJieguo = { success: false, cuowu: err.message };
            shangpin.zhuangtai = '仅本地建档';
        }
    }

    liebiao.unshift(shangpin);
    baocunShuju(WENJIAN, liebiao);
    console.log('+-+-+-+-+-+-+-+-+', '新增跨境商品建档:', suyuanMa);
    res.send({
        xiaoxi: shangLianJieguo && shangLianJieguo.success ? '商品建档成功并已上链' : '商品已建档',
        shuju: shangpin,
        shangLian: shangLianJieguo
    });
});

/**
 * PUT /api/shangpin/:suyuanMa
 * 修改商品台账（仅本地台账，链上记录不可改）
 */
luyou.put('/:suyuanMa', (req, res) => {
    const liebiao = duquShangpin();
    const suoyin = liebiao.findIndex((xiang) => xiang.suyuanMa === req.params.suyuanMa);
    if (suoyin === -1) {
        res.status(404).send({ cuowu: `商品 ${req.params.suyuanMa} 不存在` });
        return;
    }
    const keXiugai = ['shangpinMingcheng', 'pinpai', 'guige', 'yuanchandi', 'shengchanRiqi', 'baozhiqi', 'gongyingshang', 'beizhu'];
    const ti = req.body || {};
    keXiugai.forEach((ziduan) => {
        if (ti[ziduan] !== undefined) {
            liebiao[suoyin][ziduan] = ti[ziduan];
        }
    });
    liebiao[suoyin].gengxinShijian = new Date().toLocaleString('zh-CN', { hour12: false });
    baocunShuju(WENJIAN, liebiao);
    res.send({ xiaoxi: '商品档案已更新', shuju: liebiao[suoyin] });
});

/**
 * DELETE /api/shangpin/:suyuanMa
 */
luyou.delete('/:suyuanMa', (req, res) => {
    const liebiao = duquShangpin();
    const shengyu = liebiao.filter((xiang) => xiang.suyuanMa !== req.params.suyuanMa);
    if (shengyu.length === liebiao.length) {
        res.status(404).send({ cuowu: `商品 ${req.params.suyuanMa} 不存在` });
        return;
    }
    baocunShuju(WENJIAN, shengyu);
    res.send({ xiaoxi: '商品档案已删除（链上存证不可删除，仍可溯源查询）' });
});

module.exports = luyou;
