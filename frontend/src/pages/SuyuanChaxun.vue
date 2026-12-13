<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Search } from '@element-plus/icons-vue';
import { chaxunSuyuanShijianzhou } from '../api/suyuanApi.js';
import { huoquShangpinLiebiao } from '../api/shangpinApi.js';
import { pinjieXiazaiDizhi } from '../api/danzhengApi.js';
import { syDuanHaxi, syGeshihuaWenjianDaxiao } from '../gongju/syGeshihua.js';
import { syHuoquJuesePeizhi } from '../peizhi/jueseZidian.js';
import Shijianzhou from '../components/chaxun/Shijianzhou.vue';
import DanzhengHeyan from '../components/chaxun/DanzhengHeyan.vue';

// 扫码溯源与验真：按溯源码拉取全链时间轴，并支持单证原件核验
const route = useRoute();
const suyuanMa = ref('');
const jiazaiZhong = ref(false);
const cuowuXinxi = ref('');
const jieguo = ref(null);
const piciLiebiao = ref([]);

async function jiazaiPici() {
    try {
        const shangpin = await huoquShangpinLiebiao();
        piciLiebiao.value = shangpin.shuju || [];
    } catch (err) {
        piciLiebiao.value = [];
    }
}

async function chaxun(ma) {
    const mubiao = (ma || suyuanMa.value || '').trim();
    if (!mubiao) {
        ElMessage.warning('请输入溯源码，例如 FTP-2026-0001');
        return;
    }
    suyuanMa.value = mubiao;
    jiazaiZhong.value = true;
    cuowuXinxi.value = '';
    jieguo.value = null;
    try {
        jieguo.value = await chaxunSuyuanShijianzhou(mubiao);
    } catch (err) {
        cuowuXinxi.value = err.message;
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(async () => {
    await jiazaiPici();
    // 支持从其他页面带溯源码跳转过来
    const ma = String(route.query.ma || '').trim();
    if (ma) {
        chaxun(ma);
    } else if (piciLiebiao.value.length > 0) {
        chaxun(piciLiebiao.value[0].suyuanMa);
    }
});
</script>

<template>
    <div class="sy-yemian">
        <div class="sy-yemiantoubu sy-jianju-xia">
            <h2 class="sy-yemianbiaoti">扫码溯源与验真</h2>
        </div>

        <el-card class="sy-kapian" shadow="never">
            <div class="sy-chaxun-qu">
                <el-input
                    v-model="suyuanMa"
                    placeholder="请输入或扫描溯源码，例如 FTP-2026-0001"
                    clearable
                    class="sy-chaxun-shuru"
                    @keyup.enter="chaxun()"
                >
                    <template #prefix>
                        <el-icon><Search /></el-icon>
                    </template>
                </el-input>
                <el-button type="primary" :loading="jiazaiZhong" @click="chaxun()">查询溯源</el-button>
                <el-button @click="jiazaiPici">刷新批次</el-button>
            </div>

            <div v-if="piciLiebiao.length" class="sy-pici-qu">
                <span class="sy-pici-biaoti">已建档批次：</span>
                <el-tag
                    v-for="pici in piciLiebiao"
                    :key="pici.suyuanMa"
                    class="sy-cursor"
                    :effect="pici.suyuanMa === suyuanMa ? 'dark' : 'plain'"
                    @click="chaxun(pici.suyuanMa)"
                >
                    {{ pici.suyuanMa }} · {{ pici.shangpinMingcheng }}
                </el-tag>
            </div>
        </el-card>

        <el-alert v-if="cuowuXinxi" type="error" :closable="false" show-icon :title="cuowuXinxi" />

        <template v-if="jieguo">
            <el-card class="sy-kapian" shadow="never">
                <template #header>
                    <div class="sy-mokuaitoubu">
                        <span class="sy-mokuaibiaoti">批次概览</span>
                        <el-tag :type="jieguo.lianJiaoyan.valid ? 'success' : 'danger'" effect="plain">
                            {{ jieguo.lianJiaoyan.xiaoxi }}
                        </el-tag>
                    </div>
                </template>

                <el-descriptions :column="3" border size="small">
                    <el-descriptions-item label="溯源码">{{ jieguo.suyuanMa }}</el-descriptions-item>
                    <el-descriptions-item label="商品名称">{{ jieguo.shangpinMingcheng || '-' }}</el-descriptions-item>
                    <el-descriptions-item label="链上事件数">{{ jieguo.shijianzhou.length }} 笔</el-descriptions-item>
                    <el-descriptions-item label="数据来源节点">
                        {{ (syHuoquJuesePeizhi(jieguo.laiyuanJuese) || {}).mingcheng || jieguo.laiyuanJuese || '-' }}
                    </el-descriptions-item>
                    <el-descriptions-item label="全链区块数">{{ jieguo.zongQukuai }}</el-descriptions-item>
                    <el-descriptions-item label="存证单证数">{{ jieguo.danzheng.length }} 份</el-descriptions-item>
                    <el-descriptions-item v-if="jieguo.shangpin" label="品牌 / 规格">
                        {{ jieguo.shangpin.pinpai || '-' }} / {{ jieguo.shangpin.guige || '-' }}
                    </el-descriptions-item>
                    <el-descriptions-item v-if="jieguo.shangpin" label="原产地">
                        {{ jieguo.shangpin.yuanchandi || '-' }}
                    </el-descriptions-item>
                    <el-descriptions-item v-if="jieguo.shangpin" label="供应商">
                        {{ jieguo.shangpin.gongyingshang || '-' }}
                    </el-descriptions-item>
                    <el-descriptions-item v-if="jieguo.shangpin" label="生产日期 / 保质期">
                        {{ jieguo.shangpin.shengchanRiqi || '-' }} / {{ jieguo.shangpin.baozhiqi || '-' }}
                    </el-descriptions-item>
                </el-descriptions>
            </el-card>

            <el-card class="sy-kapian sy-jianju-shang" shadow="never">
                <template #header>
                    <div class="sy-mokuaitoubu">
                        <span class="sy-mokuaibiaoti">全链跨境时间轴</span>
                        <span class="sy-mokuaitishi">按区块高度顺序展示，每笔事件均可重算哈希核验</span>
                    </div>
                </template>
                <Shijianzhou :shijianzhou="jieguo.shijianzhou" />
            </el-card>

            <el-row :gutter="14" class="sy-jianju-shang">
                <el-col :xs="24" :lg="14">
                    <el-card class="sy-kapian" shadow="never">
                        <template #header>
                            <div class="sy-mokuaitoubu">
                                <span class="sy-mokuaibiaoti">关联单证</span>
                                <span class="sy-mokuaitishi">链下保存原件，链上保存指纹</span>
                            </div>
                        </template>
                        <el-table :data="jieguo.danzheng" size="small" empty-text="该批次暂无存证单证">
                            <el-table-column prop="danzhengBianhao" label="单证编号" width="170" />
                            <el-table-column prop="danzhengLeixingMingcheng" label="类型" width="110" />
                            <el-table-column prop="yuanshiMing" label="原件文件" min-width="150" show-overflow-tooltip />
                            <el-table-column label="大小" width="92" align="center">
                                <template #default="{ row }">{{ syGeshihuaWenjianDaxiao(row.wenjianDaxiao) }}</template>
                            </el-table-column>
                            <el-table-column label="指纹" width="150">
                                <template #default="{ row }">
                                    <el-tooltip :content="row.danzhengHash" placement="top">
                                        <span class="sy-dengkuan">{{ syDuanHaxi(row.danzhengHash, 8, 6) }}</span>
                                    </el-tooltip>
                                </template>
                            </el-table-column>
                            <el-table-column label="上链区块" width="92" align="center">
                                <template #default="{ row }">
                                    <el-tag v-if="row.shangLian && row.shangLian.hash" type="success" size="small">
                                        #{{ row.shangLian.index }}
                                    </el-tag>
                                    <el-tag v-else type="info" size="small">未上链</el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column label="操作" width="72" align="center">
                                <template #default="{ row }">
                                    <a class="sy-xiazai" :href="pinjieXiazaiDizhi(row.danzhengBianhao)" target="_blank">下载</a>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-card>
                </el-col>
                <el-col :xs="24" :lg="10">
                    <DanzhengHeyan :suyuan-ma="jieguo.suyuanMa" />
                </el-col>
            </el-row>
        </template>
    </div>
</template>

<style scoped>
.sy-chaxun-qu {
    display: flex;
    align-items: center;
    gap: 10px;
}

.sy-chaxun-shuru {
    max-width: 380px;
}

.sy-pici-qu {
    margin-top: 12px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.sy-pici-biaoti {
    font-size: 13px;
    color: var(--sy-cizi);
}

.sy-mokuaitishi {
    font-size: 12px;
    color: var(--sy-cizi);
}

.sy-xiazai {
    color: #007aff;
    font-size: 12px;
    text-decoration: none;
}
</style>
