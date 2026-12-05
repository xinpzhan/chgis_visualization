import type { Language, PlaceLayer } from '../types';

const DEFAULT_LAYER_LABEL_ZH: Record<PlaceLayer, string> = {
  prefecture: '州府',
  county: '县',
  town: '村镇',
};

const DEFAULT_LAYER_LABEL_EN: Record<PlaceLayer, string> = {
  prefecture: 'Prefecture',
  county: 'County',
  town: 'Village/Town',
};

/**
 * Exhaustive mapping of all 132 unique CHGIS administrative unit types (plus 村镇)
 * into English with Pinyin glosses for historical distinctions.
 */
export const ADMIN_TYPE_EN: Record<string, string> = {
  '县': 'County (Xian)',
  '州': 'Prefecture (Zhou)',
  '郡': 'Commandery (Jun)',
  '府': 'Prefecture (Fu)',
  '路': 'Circuit (Lu)',
  '防镇': 'Garrison (Fangzhen)',
  '国': 'Principality (Guo)',
  '直隶州': 'Direct Prefecture (Zhilizhou)',
  '旗': 'Banner (Qi)',
  '侯国': 'Marquisate (Houguo)',
  '长官司': 'Chief Office (Zhangguansi)',
  '厅': 'Sub-prefecture (Ting)',
  '军': 'Military Prefecture (Jun)',
  '直隶厅': 'Direct Sub-prefecture (Zhiliting)',
  '直隶廳': 'Direct Sub-prefecture (Zhiliting)',
  Zhiliting: 'Direct Sub-prefecture (Zhiliting)',
  Fu: 'Prefecture (Fu)',
  '土司': 'Tusi Chiefdom',
  '卫': 'Guard (Wei)',
  '宗': 'Dzong (Zong)',
  '城': 'Walled Town (Cheng)',
  '政权': 'Regime (Zhengquan)',
  '羁縻州': 'Jimi Prefecture (Jimizhou)',
  '行省': 'Province (Xingsheng)',
  '省': 'Province (Sheng)',
  '省级': 'Provincial Unit',
  '宣慰司': 'Pacification Commission (Xuanweisi)',
  '宣尉司': 'Pacification Commission (Xuanweisi)',
  '安抚司': 'Appeasement Commission (Anfusi)',
  '营': 'Garrison Camp (Ying)',
  '宣抚司': 'Pacification Office (Xuanfusi)',
  '将军': 'Generalship (Jiangjun)',
  '将军辖区': 'Generalship Jurisdiction',
  '土州': 'Tusi Prefecture (Tuzhou)',
  '土府': 'Tusi Prefecture (Tufu)',
  '土县': 'Tusi County (Tuxian)',
  '千户所': 'Battalion (Qianhusuo)',
  '千户': 'Chiliarchy (Qianhu)',
  '百户': 'Century (Baihu)',
  '万户府': 'Myriarchy (Wanhufu)',
  '万户': 'Myriarchy (Wanhu)',
  '县级': 'County-level Unit',
  '府级': 'Prefecture-level Unit',
  '都护府': 'Protectorate (Duhufu)',
  '赕': 'Dan District (Dan)',
  '所': 'Post (Suo)',
  '部': 'Tribe (Bu)',
  '部落': 'Tribe (Buluo)',
  '道': 'Circuit (Dao)',
  '军镇': 'Military Garrison (Junzhen)',
  '亭': 'Pavilion District (Ting)',
  '布政司': 'Provincial Administration (Buzhengsi)',
  '盟': 'League (Meng)',
  '监': 'Directorate (Jian)',
  '委员': 'Commission (Weiyuan)',
  '京師': 'Imperial Capital (Jingshi)',
  '首都': 'Capital (Shoudu)',
  '首府': 'Capital Seat (Shoufu)',
  '王畿': 'Royal Domain (Wangji)',
  '行在': 'Temporary Capital (Xingzai)',
  '佐领': 'Company (Zuoling)',
  '寨': 'Stockade (Zhai)',
  '砦': 'Fortified Village (Zhai)',
  '堡': 'Fort (Bao)',
  '非政区国土': 'Non-Admin Territory',
  '非政区辖地': 'Non-Admin Jurisdiction',
  '镇': 'Town / Garrison (Zhen)',
  '招讨司': 'Military Commission (Zhaotaosi)',
  '王国': 'Kingdom (Wangguo)',
  '牧场': 'Pasture (Muchang)',
  '节度': 'Military Circuit (Jiedu)',
  '都督': 'Area Command (Dudu)',
  '都督府': 'Area Command (Dudufu)',
  '诏': 'Zhao Kingdom (Zhao)',
  '尹': 'Metropolitan Prefecture (Yin)',
  '甸': 'Dian District (Dian)',
  '侨县': 'Émigré County (Qiaoxian)',
  '侨郡': 'Émigré Commandery (Qiaojun)',
  '留守': 'Regency Seat (Liushou)',
  '州府': 'Prefecture (Zhou/Fu)',
  '指挥司': 'Commandery Office (Zhihuisi)',
  '军民指挥司': 'Military-Civil Command (Junmin Zhihuisi)',
  '军民指挥使': 'Military-Civil Command (Junmin Zhihuishi)',
  '軍民指揮使': 'Military-Civil Command (Junmin Zhihuishi)',
  '军民府': 'Military-Civil Prefecture (Junminfu)',
  '军民安抚司': 'Military-Civil Commission (Junmin Anfusi)',
  '御夷州': 'Frontier Prefecture (Yuyizhou)',
  '办事大臣': 'Amban Jurisdiction (Banshi Dachen)',
  '内大臣': 'Grand Minister Seat (Neidachen)',
  '昂邦章京': 'Amban-Janggin Seat (Angbang Zhangjing)',
  '章京辖区': 'Janggin Jurisdiction',
  '地区': 'Region (Diqu)',
  '地方': 'Region (Difang)',
  '辖区': 'Jurisdiction (Xiaqu)',
  '直辖地': 'Direct Jurisdiction',
  '夷': 'Frontier Tribe (Yi)',
  '川': 'River Valley (Chuan)',
  '邑': 'Township (Yi)',
  '典农校尉': 'Agricultural Commandant (Diannong Xiaowei)',
  '典农都尉': 'Agricultural Commandant (Diannong Duwei)',
  '屯田都尉': 'Garrison Farm Commandant (Tuntian Duwei)',
  '属国都尉': 'Dependent State Commandant (Shuguo Duwei)',
  '南部都尉': 'Southern Commandant (Nanbu Duwei)',
  '都尉': 'Commandant (Duwei)',
  '校尉': 'Colonel Command (Xiaowei)',
  '直隶县': 'Direct County (Zhilixian)',
  '长史府': 'Chief Clerk Office (Zhangshifu)',
  '督办区': 'Commissioned District (Dubanqu)',
  '都司': 'Regional Military Commission (Dusi)',
  '行都司': 'Branch Military Commission (Xingdusi)',
  '卿': 'Fief (Qing)',
  '属国': 'Dependent State (Shuguo)',
  '都监': 'Military Inspector (Dujian)',
  '总管府': 'Route Command (Zongguanfu)',
  '羁縻府': 'Jimi Prefecture (Jimifu)',
  '羁縻县': 'Jimi County (Jimixian)',
  '巡检司': 'Police Office (Xunjiansi)',
  '设治局': 'Preparatory Bureau (Shezhiju)',
  '长官副司': 'Deputy Chief Office (Zhangguan Fusi)',
  '尉司': 'Command Office (Weisi)',
  '行部': 'Branch Division (Xingbu)',
  '州判': 'Sub-prefecture Judge Seat (Zhoupan)',
  '山洞': 'Mountain Valley (Shandong)',
  '苴': 'Ju Settlement (Ju)',
  '施': 'Shi District (Shi)',
  '连': 'Lian District (Lian)',
  '逻': 'Luo Post (Luo)',
  '西藏': 'Tibet (Xizang)',
  '青海': 'Qinghai',
  jp: 'Prefecture-level Unit',
  wz: 'Frontier Unit',
  '村镇': 'Village/Town',
};

const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

export function translatePlaceType(
  type: string | undefined,
  layer: PlaceLayer,
  lang: Language
): string {
  const trimmed = type?.trim() ?? '';
  if (lang === 'zh') {
    return trimmed || DEFAULT_LAYER_LABEL_ZH[layer];
  }

  if (!trimmed) {
    return DEFAULT_LAYER_LABEL_EN[layer];
  }

  const mapped = ADMIN_TYPE_EN[trimmed];
  if (mapped) {
    return mapped;
  }

  // Never emit CJK characters in English mode
  if (CJK_RE.test(trimmed)) {
    return DEFAULT_LAYER_LABEL_EN[layer];
  }

  return trimmed;
}
