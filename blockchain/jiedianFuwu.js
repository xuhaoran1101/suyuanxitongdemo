const express = require('express');
const cors = require('cors');
function qidongJiedianFuwu({ apiDuankou, jiedianJuese, blockchain, p2p }) {
    const app = express();
    app.use(cors());
    app.use(express.json());
    app.get('/nodeinfo', (req, res) => {
        const jiaoyanJieguo = blockchain.jiaoyanQukuailianXiangqing();
        res.send({
            juese: jiedianJuese,
            p2pPort: p2p.serverPort,
            apiPort: apiDuankou,
            blockCount: blockchain.blockchain.length,
            latestHash: blockchain.latestBlock.hash,
            valid: jiaoyanJieguo.valid,
            peerCount: p2p.peers.length
        });
    });
    app.get('/blocks', (req, res) => {
        res.send(blockchain.blockchain);
    });
    app.get('/validate', (req, res) => {
        const jiaoyanJieguo = blockchain.jiaoyanQukuailianXiangqing();
        res.send(jiaoyanJieguo);
    });
    app.post('/mineBlock', (req, res) => {
        const { data } = req.body || {};
        if (data === undefined || data === null || data === '') {
            res.status(400).send({ error: '缺少区块 data 参数' });
            return;
        }
        try {
            const xinQukuai = blockchain.mine(data);
            p2p.broadcastLatest();
            console.log('+++++++++++', `[${jiedianJuese}] 挖矿出块并广播 #${xinQukuai.index}`);
            res.send(xinQukuai);
        } catch (err) {
            console.log('=-=-=-=-=-=', '挖矿出块失败:', err.message);
            res.status(500).send({ error: err.message });
        }
    });
    app.get('/peers', (req, res) => {
        const linjuLiebiao = p2p.peers.map((peer) => {
            const host = peer.peerInfo?.host || peer.remoteAddress;
            const port = peer.peerInfo?.port || peer.remotePort;
            return `${host}:${port}`;
        });
        res.send(linjuLiebiao);
    });
    app.post('/addPeer', (req, res) => {
        const qingqiuTi = req.body || {};
        let mubiaoHost = qingqiuTi.host;
        let mubiaoPort = qingqiuTi.port;
        if (!mubiaoHost && typeof qingqiuTi.peer === 'string' && qingqiuTi.peer.includes(':')) {
            const [dizhi, duankou] = qingqiuTi.peer.split(':');
            mubiaoHost = dizhi;
            mubiaoPort = duankou;
        }
        const duankouShuzi = Number(mubiaoPort);
        if (!mubiaoHost || !Number.isInteger(duankouShuzi) || duankouShuzi <= 0) {
            res.status(400).send({ error: '请传入有效的 host 和 port（或 peer: "host:port"）' });
            return;
        }
        try {
            p2p.connectToPeer(mubiaoHost, duankouShuzi);
            res.send({ message: `正在连接 ${mubiaoHost}:${duankouShuzi}` });
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    });
    app.post('/sync', (req, res) => {
        const yifasong = p2p.syncWithPeers();
        if (!yifasong) {
            res.status(400).send({ error: '当前没有已连接的邻居节点，无法同步' });
            return;
        }
        res.send({ message: '已向邻居节点发送同步请求，请稍后刷新查看区块状态' });
    });
    const httpFuwu = app.listen(apiDuankou, () => {
        console.log('+-+-+-+-+-+-+-+-+', `[${jiedianJuese}] HTTP API 已启动: http://127.0.0.1:${apiDuankou}`);
    });
    return httpFuwu;
}

module.exports = { qidongJiedianFuwu };
