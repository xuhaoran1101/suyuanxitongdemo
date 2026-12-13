/**
 * 后端接口冒烟测试：先启动 npm start，再另开终端执行 npm run ceshi
 * 顺序覆盖：健康检查 -> 节点状态 -> 商品建档 -> 流转事件上链 -> 单证存证 -> 溯源时间轴 -> 单证核验
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const JICHU = process.env.BACKEND_URL || 'http://127.0.0.1:4000';

async function qingqiu(lujing, options) {
    const xiangying = await fetch(`${JICHU}${lujing}`, options);
    const wenben = await xiangying.text();
    let shuju = null;
    try {
        shuju = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        shuju = wenben;
    }
    return { status: xiangying.status, shuju };
}

function dayinBiaoti(biaoti) {
    console.log(`\n========== ${biaoti} ==========`);
}

async function zhixing() {
    dayinBiaoti('1. 健康检查');
    const jiankang = await qingqiu('/api/jiankang');
    console.log(jiankang.status, jiankang.shuju);

    dayinBiaoti('2. 三个区块链节点状态');
    const zhuangtai = await qingqiu('/api/jiedian/zhuangtai');
    console.log(`在线节点: ${zhuangtai.shuju.zaixianShu}/${zhuangtai.shuju.zongshu}，全网一致: ${zhuangtai.shuju.quanwangYizhi}`);
    zhuangtai.shuju.jiedian.forEach((jiedian) => {
        console.log(`  [${jiedian.juese}] 在线=${jiedian.zaixian} 块高=${jiedian.blockCount} 邻居=${jiedian.peerCount} 校验=${jiedian.valid} ${jiedian.tihuanDingwei}`);
    });

    dayinBiaoti('3. 商品建档（同时上链）');
    const suyuanMa = `FTP-TEST-${Date.now().toString().slice(-6)}`;
    const dengji = await qingqiu('/api/shangpin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            suyuanMa,
            shangpinMingcheng: '澳洲进口成人奶粉（接口测试）',
            pinpai: '测试品牌',
            guige: '900g/罐',
            yuanchandi: '澳大利亚',
            juese: 'gongyingshang'
        })
    });
    console.log(dengji.status, dengji.shuju.xiaoxi, dengji.shuju.shangLian);

    dayinBiaoti('4. 提交两个流转事件上链');
    const shijianLiebiao = [
        { juese: 'wuliu', huanjie: 'baoshui_ruku' },
        { juese: 'haiguan', huanjie: 'haiguan_fangxing' }
    ];
    for (const shijian of shijianLiebiao) {
        const jieguo = await qingqiu('/api/suyuan/shijian', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ suyuanMa, ...shijian })
        });
        console.log(jieguo.status, jieguo.shuju.xiaoxi || jieguo.shuju.cuowu, jieguo.shuju.jiedian, jieguo.shuju.qukuai ? `#${jieguo.shuju.qukuai.index}` : '');
    }

    dayinBiaoti('5. 上传单证并上链存证');
    const linshiWenjian = path.join(os.tmpdir(), `ceshi-danzheng-${Date.now()}.txt`);
    fs.writeFileSync(linshiWenjian, `测试单证原件\n溯源码：${suyuanMa}\n`, 'utf8');
    const biaodan = new FormData();
    biaodan.append('wenjian', new Blob([fs.readFileSync(linshiWenjian)]), '测试单证.txt');
    biaodan.append('suyuanMa', suyuanMa);
    biaodan.append('juese', 'haiguan');
    const shangchuan = await qingqiu('/api/danzheng/shangchuan', { method: 'POST', body: biaodan });
    console.log(shangchuan.status, shangchuan.shuju.xiaoxi || shangchuan.shuju.cuowu, '指纹:', shangchuan.shuju.shuju && shangchuan.shuju.shuju.danzhengHash);

    dayinBiaoti('6. 溯源时间轴查询');
    const chaxun = await qingqiu(`/api/suyuan/${suyuanMa}`);
    console.log(`状态码: ${chaxun.status}，事件数: ${(chaxun.shuju.shijianzhou || []).length}，链校验: ${chaxun.shuju.lianJiaoyan && chaxun.shuju.lianJiaoyan.valid}`);
    (chaxun.shuju.shijianzhou || []).forEach((xiang) => {
        console.log(`  #${xiang.index} ${xiang.huanjieMingcheng} @${xiang.didian} hash=${xiang.hash.slice(0, 16)}...`);
    });

    dayinBiaoti('7. 单证核验（重新上传同一原件比对链上指纹）');
    const heyanBiaodan = new FormData();
    heyanBiaodan.append('wenjian', new Blob([fs.readFileSync(linshiWenjian)]), '测试单证.txt');
    heyanBiaodan.append('suyuanMa', suyuanMa);
    const heyan = await qingqiu('/api/danzheng/heyan', { method: 'POST', body: heyanBiaodan });
    console.log(heyan.status, heyan.shuju.shuju ? heyan.shuju.shuju.xiaoxi : heyan.shuju.cuowu);
    fs.unlinkSync(linshiWenjian);

    dayinBiaoti('8. 区块链账本');
    const qukuai = await qingqiu('/api/jiedian/qukuai');
    console.log(`账本块数: ${qukuai.shuju.zongshu}，来源节点: ${qukuai.shuju.laiyuanJuese}`);

    console.log('\n冒烟测试结束。若以上输出无 cuowu 字段，说明后端与区块链端联通正常。');
}

zhixing().catch((err) => {
    console.log('=-=-=-=-=-=', '测试执行失败:', err.message);
    console.log('请确认后端是否已启动：cd backend && npm start');
});
