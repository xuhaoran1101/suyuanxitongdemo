/**
 * 角色配置：三个业务节点（海外供应商 / 保税物流仓 / 自贸港海关）的地址与展示信息
 * 与前端 src/peizhi/jueseZidian.js 保持一致，避免前后端字典漂移
 */
const jiedianPeizhi = [
    {
        bianhao: 1,
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        jiancheng: '供应商',
        jiedianShuoming: '节点 1 · API 3001 / P2P 2727',
        api: 'http://127.0.0.1:3001',
        p2pDuankou: 2727,
        morenDidian: '澳大利亚墨尔本工厂',
        yunxuHuanjie: ['chuchang_beian', 'haiwai_fahuo'],
        yanse: '#007aff'
    },
    {
        bianhao: 2,
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        jiancheng: '物流仓',
        jiedianShuoming: '节点 2 · API 3002 / P2P 2728',
        api: 'http://127.0.0.1:3002',
        p2pDuankou: 2728,
        morenDidian: '海口自贸港保税仓库',
        yunxuHuanjie: ['haiyun_yunshu', 'baoshui_ruku', 'wenkong_xunjian'],
        yanse: '#28cd41'
    },
    {
        bianhao: 3,
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        jiancheng: '海关',
        jiedianShuoming: '节点 3 · API 3003 / P2P 2729',
        api: 'http://127.0.0.1:3003',
        p2pDuankou: 2729,
        morenDidian: '海口综合保税区查验场',
        yunxuHuanjie: ['baoguan_heyan', 'haiguan_fangxing'],
        yanse: '#ff9500'
    }
];

// 流转环节：编码 -> 中文名称
const huanjieMingcheng = {
    chuchang_beian: '出厂备案',
    haiwai_fahuo: '海外离港发货',
    haiyun_yunshu: '国际海运运输',
    baoshui_ruku: '自贸港保税入库',
    wenkong_xunjian: '保税仓温控巡检',
    baoguan_heyan: '报关单证核验',
    haiguan_fangxing: '自贸港海关查验放行',
    shangpin_dengji: '商品建档',
    danzheng_cunzheng: '电子单证存证'
};

// 单证类型
const danzhengLeixing = {
    yuandiZheng: '原产地证明',
    weishengZheng: '卫生证书',
    baoguandan: '报关单',
    jianyanBaogao: '检验报告',
    qita: '其他单证'
};

/**
 * 按角色编码取节点配置
 */
function quJiedianByJuese(juese) {
    return jiedianPeizhi.find((jiedian) => jiedian.juese === juese) || null;
}

/**
 * 按编号取节点配置
 */
function quJiedianByBianhao(bianhao) {
    return jiedianPeizhi.find((jiedian) => String(jiedian.bianhao) === String(bianhao)) || null;
}

/**
 * 流转环节编码转中文，未知编码原样返回
 */
function quHuanjieMingcheng(huanjie) {
    return huanjieMingcheng[huanjie] || huanjie || '未知环节';
}

/**
 * 角色编码转中文名称
 */
function quJueseMingcheng(juese) {
    const jiedian = quJiedianByJuese(juese);
    return jiedian ? jiedian.mingcheng : (juese || '未知角色');
}

module.exports = {
    jiedianPeizhi,
    huanjieMingcheng,
    danzhengLeixing,
    quJiedianByJuese,
    quJiedianByBianhao,
    quHuanjieMingcheng,
    quJueseMingcheng
};
