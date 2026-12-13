<script setup>
import { reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import { syShangchuanWenjian } from '../../api/syQingqiu.js';
import { pinjieXiazaiDizhi } from '../../api/danzhengApi.js';
import { syDuanHaxi, syGeshihuaWenjianDaxiao } from '../../gongju/syGeshihua.js';
import { jueseXuanxiangLiebiao } from '../../peizhi/jueseZidian.js';

// 电子单证上传存证：原件落盘 -> SHA-256 指纹 -> 签名 -> 指纹上链
const props = defineProps({
    shangpinLiebiao: {
        type: Array,
        default: () => [],
    },
    danzhengLiebiao: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['chenggong']);

const shangchuanZhong = ref(false);
const wenjianDuiXiang = ref(null);
const biaodan = reactive({
    suyuanMa: '',
    danzhengLeixing: 'yuandiZheng',
    danzhengMingcheng: '',
    juese: 'haiguan',
});

const danzhengLeixingXuanxiang = [
    { bianma: 'yuandiZheng', mingcheng: '原产地证明' },
    { bianma: 'weishengZheng', mingcheng: '卫生证书' },
    { bianma: 'baoguandan', mingcheng: '报关单' },
    { bianma: 'jianyanBaogao', mingcheng: '检验报告' },
    { bianma: 'qita', mingcheng: '其他单证' },
];

// 只保留最后一个文件，避免重复提交
function chuliWenjian(wenjian, wenjianLie) {
    wenjianDuiXiang.value = wenjian;
    if (wenjianLie.length > 1) {
        wenjianLie.splice(0, wenjianLie.length - 1);
    }
    if (!biaodan.danzhengMingcheng) {
        biaodan.danzhengMingcheng = wenjian.name;
    }
}

function yichuWenjian() {
    wenjianDuiXiang.value = null;
}

async function shangchuan() {
    if (!wenjianDuiXiang.value) {
        ElMessage.warning('请选择要上传的单证原件');
        return;
    }
    if (!biaodan.suyuanMa.trim()) {
        ElMessage.warning('请选择溯源码，未关联溯源码的单证无法上链存证');
        return;
    }
    const biaodanShuju = new FormData();
    biaodanShuju.append('wenjian', wenjianDuiXiang.value.raw);
    biaodanShuju.append('suyuanMa', biaodan.suyuanMa.trim());
    biaodanShuju.append('danzhengLeixing', biaodan.danzhengLeixing);
    biaodanShuju.append('danzhengMingcheng', biaodan.danzhengMingcheng || wenjianDuiXiang.value.name);
    biaodanShuju.append('juese', biaodan.juese);

    shangchuanZhong.value = true;
    try {
        const jieguo = await syShangchuanWenjian('/api/danzheng/shangchuan', biaodanShuju);
        const shangLian = jieguo.shuju.shangLian;
        if (shangLian && shangLian.hash) {
            ElMessage.success(`上传成功，指纹已上链存证（区块 #${shangLian.index}）`);
        } else {
            ElMessage.warning(jieguo.xiaoxi || '上传成功，但上链未成功');
        }
        wenjianDuiXiang.value = null;
        biaodan.danzhengMingcheng = '';
        emit('chenggong', jieguo.shuju);
    } catch (err) {
        ElMessage.error(err.message);
    } finally {
        shangchuanZhong.value = false;
    }
}
</script>

<template>
    <el-card class="sy-kapian" shadow="never">
        <template #header>
            <div class="sy-mokuaitoubu">
                <span class="sy-mokuaibiaoti">③ 电子单证上传存证</span>
                <span class="sy-mokuaitishi">原件生成 SHA-256 指纹并上链，原件本身留在链下</span>
            </div>
        </template>

        <el-form :model="biaodan" label-width="88px">
            <el-row :gutter="12">
                <el-col :span="24">
                    <el-form-item label="单证原件" required>
                        <el-upload
                            drag
                            :auto-upload="false"
                            :limit="1"
                            :on-change="chuliWenjian"
                            :on-remove="yichuWenjian"
                            style="width: 100%"
                        >
                            <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
                            <div class="el-upload__text">把单证拖到这里，或<em>点击选择文件</em></div>
                            <template #tip>
                                <div class="el-upload__tip">支持 PDF、图片、Office 文档，单个文件不超过 20MB</div>
                            </template>
                        </el-upload>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="溯源码" required>
                        <el-select
                            v-model="biaodan.suyuanMa"
                            filterable
                            allow-create
                            default-first-option
                            placeholder="选择已建档批次"
                            style="width: 100%"
                        >
                            <el-option
                                v-for="shangpin in shangpinLiebiao"
                                :key="shangpin.suyuanMa"
                                :label="`${shangpin.suyuanMa} · ${shangpin.shangpinMingcheng}`"
                                :value="shangpin.suyuanMa"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="单证类型">
                        <el-select v-model="biaodan.danzhengLeixing" style="width: 100%">
                            <el-option
                                v-for="xiang in danzhengLeixingXuanxiang"
                                :key="xiang.bianma"
                                :label="xiang.mingcheng"
                                :value="xiang.bianma"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="单证名称">
                        <el-input v-model="biaodan.danzhengMingcheng" placeholder="默认取文件名" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="存证节点">
                        <el-select v-model="biaodan.juese" style="width: 100%">
                            <el-option
                                v-for="xiang in jueseXuanxiangLiebiao"
                                :key="xiang.juese"
                                :label="xiang.mingcheng"
                                :value="xiang.juese"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
            </el-row>

            <div class="sy-biaodan-jiaobiao">
                <el-button type="primary" :loading="shangchuanZhong" @click="shangchuan">上传并存证</el-button>
            </div>
        </el-form>

        <!-- 已存证单证列表 -->
        <div class="sy-jianju-shang">
            <div class="sy-mokuaibiaoti sy-jianju-xia">已存证单证（{{ danzhengLiebiao.length }}）</div>
            <el-table :data="danzhengLiebiao" size="small" empty-text="暂无单证记录">
                <el-table-column prop="danzhengBianhao" label="单证编号" width="170" />
                <el-table-column prop="suyuanMa" label="溯源码" width="140" />
                <el-table-column prop="danzhengLeixingMingcheng" label="类型" width="110" />
                <el-table-column prop="yuanshiMing" label="原件文件" min-width="160" show-overflow-tooltip />
                <el-table-column label="大小" width="92" align="center">
                    <template #default="{ row }">{{ syGeshihuaWenjianDaxiao(row.wenjianDaxiao) }}</template>
                </el-table-column>
                <el-table-column label="SHA-256 指纹" width="170">
                    <template #default="{ row }">
                        <el-tooltip :content="row.danzhengHash" placement="top">
                            <span class="sy-dengkuan">{{ syDuanHaxi(row.danzhengHash, 10, 8) }}</span>
                        </el-tooltip>
                    </template>
                </el-table-column>
                <el-table-column label="上链区块" width="100" align="center">
                    <template #default="{ row }">
                        <el-tag v-if="row.shangLian && row.shangLian.hash" type="success" size="small">
                            #{{ row.shangLian.index }}
                        </el-tag>
                        <el-tag v-else type="info" size="small">未上链</el-tag>
                    </template>
                </el-table-column>
                <el-table-column label="操作" width="80" align="center">
                    <template #default="{ row }">
                        <a class="sy-xiazai" :href="pinjieXiazaiDizhi(row.danzhengBianhao)" target="_blank">下载</a>
                    </template>
                </el-table-column>
            </el-table>
        </div>
    </el-card>
</template>

<style scoped>
.sy-mokuaitishi {
    font-size: 12px;
    color: var(--sy-cizi);
}

.sy-biaodan-jiaobiao {
    display: flex;
    justify-content: flex-end;
}

.sy-xiazai {
    color: #007aff;
    font-size: 12px;
    text-decoration: none;
}
</style>
