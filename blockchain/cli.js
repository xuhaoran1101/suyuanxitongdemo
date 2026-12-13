const path = require('path');
const Blockchain = require('./Blockchain.js');
const PeerToPeer = require('./P2p.js');

// 交互式命令行模式下，账本单独存一份，避免与三个节点的数据互相干扰
const cunchuLujing = path.join(__dirname, 'data', 'chain-cli.json');
const blockchain = new Blockchain(cunchuLujing);
const p2p = new PeerToPeer(blockchain);

/**
 * 交互式命令行入口：vorpal 会自动把本函数作为插件加载
 */
function cli(vorpal) {
    vorpal
        .use(huanyingZhiling)
        .use(kuaiLianZhiling)
        .use(waKuangZhiling)
        .use(jiaoyanZhiling)
        .use(linjuZhiling)
        .use(lianjieZhiling)
        .use(tongbuZhiling)
        .delimiter('blockchain>>>>>>>>> ')
        .show();
}

module.exports = cli;

// 欢迎指令
function huanyingZhiling(vorpal) {
    vorpal.log('欢迎来到自贸港溯源链命令行界面');
    vorpal.exec('help');
}

// 查看整条链
function kuaiLianZhiling(vorpal) {
    vorpal
        .command('blockchain', '查看当前整条区块链')
        .alias('bc')
        .action(function (args, callback) {
            this.log(JSON.stringify(blockchain.blockchain, null, 2));
            callback();
        });
}

// 挖矿上链
function waKuangZhiling(vorpal) {
    vorpal
        .command('mine <data>', '挖矿生成新区块，eg: mine "FTP-2026-0001"')
        .alias('m')
        .action(function (args, callback) {
            if (!args.data) {
                this.log('请提供区块数据，eg: mine "FTP-2026-0001"');
                callback();
                return;
            }
            try {
                const xinQukuai = blockchain.mine(args.data);
                p2p.broadcastLatest();
                this.log(`挖矿成功：区块 #${xinQukuai.index}，hash: ${xinQukuai.hash}`);
            } catch (err) {
                this.log(`挖矿失败：${err.message}`);
            }
            callback();
        });
}

// 校验整条链
function jiaoyanZhiling(vorpal) {
    vorpal
        .command('validate', '校验当前区块链是否合法')
        .alias('v')
        .action(function (args, callback) {
            const jieguo = blockchain.jiaoyanQukuailianXiangqing();
            this.log(`块高: ${jieguo.latestIndex}，区块数: ${jieguo.blockCount}，校验结果: ${jieguo.valid ? '正常' : '异常'}`);
            jieguo.xiangqing.forEach((xiang) => {
                this.log(`  #${xiang.index} ${xiang.valid ? '✔' : '✘'} ${xiang.yuanyin}`);
            });
            callback();
        });
}

// 查看邻居
function linjuZhiling(vorpal) {
    vorpal
        .command('peers', '查看已连接的邻居节点')
        .alias('p')
        .action(function (args, callback) {
            if (p2p.peers.length === 0) {
                this.log('当前没有已连接的邻居节点');
            } else {
                this.log(`已连接邻居节点数量: ${p2p.peers.length}`);
                p2p.peers.forEach((peer, index) => {
                    const host = peer.peerInfo?.host || peer.remoteAddress;
                    const port = peer.peerInfo?.port || peer.remotePort;
                    this.log(`节点 ${index + 1}: ${host}:${port}`);
                });
            }
            callback();
        });
}

// 连接邻居
function lianjieZhiling(vorpal) {
    vorpal
        .command('connect <host> <port>', '连接邻居节点，eg: connect 127.0.0.1 2727')
        .alias('c')
        .action(function (args, callback) {
            try {
                p2p.connectToPeer(args.host, Number(args.port));
                this.log(`正在连接 ${args.host}:${args.port}`);
            } catch (err) {
                this.log(`连接失败：${err.message}`);
            }
            callback();
        });
}

// 触发同步
function tongbuZhiling(vorpal) {
    vorpal
        .command('sync', '向邻居节点请求整条链并同步')
        .alias('s')
        .action(function (args, callback) {
            const yifasong = p2p.syncWithPeers();
            this.log(yifasong ? '已向邻居节点发送同步请求' : '当前没有已连接的邻居节点，无法同步');
            callback();
        });
}
