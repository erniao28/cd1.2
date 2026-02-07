
import { GoogleGenAI, Type } from "@google/genai";
import { Quotation, MaturityInfo } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const STANDARD_BANKS = `
【大行及股份制】
工商银行 农业银行 中国银行 建设银行 交通银行 邮储银行
中信银行 光大银行 华夏银行 广发银行 平安银行 招商银行 浦发银行 兴业银行 浙商银行 渤海银行 恒丰银行

【城商行】
北京银行 上海银行 江苏银行 宁波银行 南京银行 杭州银行 厦门国际银行 汉口银行 长沙银行 成都银行 重庆银行 贵阳银行 郑州银行 青岛银行 西安银行 苏州银行 河北银行 哈尔滨银行 大连银行 盛京银行 吉林银行 内蒙古银行 宁夏银行 甘肃银行 中原银行 湖北银行 温州银行 台州银行 厦门银行 齐鲁银行 威海银行 晋商银行 东莞银行 广州银行 珠海华润银行 泰隆银行 青海银行 新疆银行 绍兴银行 湖州银行 嘉兴银行 金华银行 海峡银行 泉州银行 赣州银行 上饶银行 日照银行 烟台银行 齐商银行 华兴银行 民泰银行 邯郸银行 邢台银行 沧州银行 承德银行 衡水银行 乌海银行 鄂尔多斯银行 抚顺银行 鞍山银行 丹东银行 营口银行 阜新银行 辽阳银行 铁岭银行 朝阳银行

【农商行】
重庆农商 上海农商 广州农商 深圳农商 东莞农商 顺德农商 天津农商 武汉农商 长沙农商行 江南农商 南海农商 珠海农商 佛山农商 无锡农商 常熟农商 张家港农商 江阴农商 吴江农商 太仓农商 昆山农商
`;

export async function parseMaturityDates(text: string): Promise<MaturityInfo[]> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `
      从以下文本中提取 NCD 到期日基准信息。
      标准格式示例: "(1M 到期日 2025/10/16 周四)"
      输出格式: JSON 数组，包含 tenor (如 1M, 3M, 1Y), date (YYYY/MM/DD), weekday (如 周四)。
      文本内容:
      ${text}
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            tenor: { type: Type.STRING },
            date: { type: Type.STRING },
            weekday: { type: Type.STRING }
          },
          required: ["tenor", "date", "weekday"]
        }
      }
    }
  });
  return JSON.parse(response.text || "[]");
}

export async function parseQuotations(text: string, defaultWeekday: string): Promise<Partial<Quotation>[]> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `
      你是一个专业的 NCD (同业存单) 报价录入员。
      请从文本中解析出所有报价信息。
      默认起息日/星期: ${defaultWeekday}。
      
      【标准银行名称映射参考库】:
      ${STANDARD_BANKS}

      【解析规则强化】:
      1. 期限 (Tenor) 归一化 (极度重要):
         - "一个月", "1个月", "1m", "1M" -> 统一输出 "1M"
         - "三个月", "3个月", "3m", "3M" -> 统一输出 "3M"
         - "六个月", "6个月", "6m", "6M" -> 统一输出 "6M"
         - "九个月", "9个月", "9m", "9M" -> 统一输出 "9M"
         - "一年", "12个月", "12m", "1y", "1Y" -> 统一输出 "1Y"
      2. 银行分类 (category):
         - 属于“大行及股份制” -> 设为 'BIG' (Rating设为 AAA)
         - 属于“城商行”或“农商行”且评级为AAA -> 设为 'AAA' (Rating设为 AAA)
         - 评级为AA+ -> 设为 'AAplus'
         - 其余 -> 设为 'AA_BELOW'
      3. 收益率 (yieldRate): 只提取纯数字部分，不要带符号。符号由逻辑层处理。
      4. 募集量 (volume): 提取如 "40e", "10亿", "5e" 等，若有 "+" 号也包含。
      5. 银行名称: 必须映射为标准库中的全称。
      
      待处理文本:
      ${text}
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            bankName: { type: Type.STRING },
            rating: { type: Type.STRING, description: "AAA, AA+ etc" },
            category: { type: Type.STRING, enum: ['BIG', 'AAA', 'AAplus', 'AA_BELOW'] },
            tenor: { type: Type.STRING },
            yieldRate: { type: Type.STRING },
            volume: { type: Type.STRING },
            remarks: { type: Type.STRING },
            weekday: { type: Type.STRING }
          },
          required: ["bankName", "tenor", "yieldRate", "category"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
}
