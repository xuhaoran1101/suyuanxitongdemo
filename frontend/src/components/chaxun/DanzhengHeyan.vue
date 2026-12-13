<script setup>
import { ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import { heyanDanzhengWenjian } from '../../api/danzhengApi.js';
import { syDuanHaxi } from '../../gongju/syGeshihua.js';

// 单证核验：重新上传原件，与链上存证的 SHA-256 指纹比对
const props = defineProps({
    suyuanMa: {
        type: String,
        default: '',
    },
});

const heyanZhong = ref(false);
const wenjianDuiXiang = ref(null);
const jieguo = ref(null);

// 外部溯源码变化时清空上一轮核验结果，避免误读
watch(() => props.suyuanMa, () => {
    jieguo.value = null;
    wenjianDuiXiang.value = null;
});

function chuliWenjian(wenjian, wenjianLie) {
    wenjianDuiXiang.value = wenjian;
    if (wenjianLie.length > 1) {
        wenjianLie.splice(0, wenjianLie.length - 1);
    }
    jieguo.value = null;
}

function yichuWenjian() {
    wenjianDuiXiang.value = null;
}

async function heyan() {
    if (!wenjianDuiXiang.value) {
        ElMessage.warning('请选择要核验的单证原件');
        return;
    }
    heyanZhong.value = true;
    try {
        const fanhui = await heyanDanzhengWenjian(wenjianDuiXiang.value.raw, props.suyuanMa);
        jieguo.value = fanhui.shuju;
        if (fanhui.shuju.yizhi) {
            ElMessage.success('核验通过：原件与链上指纹一致');
        } else {
            ElMessage.error('核验未通过：链上找不到匹配的存证指纹');
        }
    } catch (err) {
        ElMessage.error(err.message);
    } finally {
        heyanZhong.value = false;
    }
}
</script>

<template>
    <el-card class="sy-kapian" shadow="never">
        <template #header>
            <div class="sy-mokuaitoubu">
                <span class="sy-mokuaibiaoti">单证原件核验</span>
                <span class="sy-mokuaitishi">上传原件 → 重算 SHA-256 → 与链上指纹比对</span>
            </div>
        </template>

        <el-upload
            drag
            :auto-upload="false"
            :limit="1"
            :on-change="chuliWenjian"
            :on-remove="yichuWenjian"
            style="width: 100%"
        >
            <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
            <div class="el-upload__text">把待核验的单证拖到这里，或<em>点击选择文件</em></div>
            <template #tip>
                <div class="el-upload__tip">
                    {{ suyuanMa ? `当前比对范围：溯源码 ${suyuanMa}` : '未指定溯源码，将在全链范围内比对' }}
                </div>
            </template>
        </el-upload>

        <div class="sy-heyan-caozuo">
            <el-button type="primary" :loading="heyanZhong" @click="heyan">开始核验</el-button>
        </div>

        <el-alert
            v-if="jieguo"
            class="sy-jianju-shang"
            :type="jieguo.yizhi ? 'success' : 'error'"
            :closable="false"
            show-icon
            :title="jieguo.xiaoxi"
        />

        <div v-if="jieguo" class="sy-heyan-jieguo">
            <div><b>当前文件指纹：</b><span class="sy-dengkuan">{{ jieguo.dangqianHash }}</span></div>
            <div v-if="jieguo.lianShangHash"><b>链上存证指纹：</b><span class="sy-dengkuan">{{ jieguo.lianShangHash }}</span></div>
            <div v-if="jieguo.qukuaiIndex !== null && jieguo.qukuaiIndex !== undefined">
                <b>命中区块：</b>#{{ jieguo.qukuaiIndex }}
                <span class="sy-dengkuan">（{{ syDuanHaxi(jieguo.qukuaiHash, 12, 8) }}）</span>
            </div>
            <div v-if="jieguo.danzhengBianhao"><b>单证编号：</b>{{ jieguo.danzhengBianhao }}</div>
            <div v-if="jieguo.suyuanMa"><b>溯源码：</b>{{ jieguo.suyuanMa }}</div>
        </div>
    </el-card>
</template>

<style scoped>
.sy-mokuaitishi {
    font-size: 12px;
    color: var(--sy-cizi);
}

.sy-heyan-caozuo {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

.sy-heyan-jieguo {
    margin-top: 12px;
    padding: 12px;
    border-radius: 10px;
    background: rgba(242, 244, 248, 0.7);
    border: 1px dashed rgba(60, 60, 67, 0.14);
    font-size: 13px;
    line-height: 1.8;
    color: var(--sy-cizi);
}

.sy-heyan-jieguo b {
    color: var(--sy-zhuzi);
    font-weight: 600;
}
</style>
