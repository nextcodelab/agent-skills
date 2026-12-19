import type { Tpl } from '../types';
import names from '../i18n/dict/en/templates-data';

const sampleText: Record<string, string> = {
  '关键是坚持': 'Consistency is key', '每天进步一点点': 'Make a little progress every day',
  '先讲结论，再讲方法': 'Start with the conclusion, then explain how',
  '真正拉开差距的，不是天赋，是复利。': 'Small gains compound over time.', '— 创作者笔记': '— Creator Notes',
  '李明': 'Alex Morgan', '产品经理 · 分享增长方法论': 'Product Manager · Growth Strategies',
  '双击关注，下期更精彩': 'Follow for the next episode', '关注': 'Follow',
  '三步搞定': 'Three Simple Steps', '找到核心问题': 'Identify the core problem',
  '拆成可执行动作': 'Break it into practical steps', '每天复盘一次': 'Review your progress daily',
  '完播率提升': 'Higher completion rate', '改开头 3 秒之后': 'After rewriting the first three seconds',
  '为什么大多数人坚持不下来': 'Why Most People Give Up', '限时': 'Limited Time',
  '别再瞎努力了': 'Make Your Effort Count', '这 3 个方法才真正有效': 'Three methods that work',
  '今天必做 3 件事': 'Three Things to Do Today', '发一条有观点的内容': 'Post a clear point of view',
  '回复 10 条私信': 'Reply to 10 messages', '复盘数据 15 分钟': 'Review your data for 15 minutes',
  '乱剪 · 没结构': 'Before · Unstructured', '节奏稳 · 完播高': 'After · Clear pacing',
  '重点：别在前 3 秒铺垫太长': 'Make the first three seconds count',
  '点赞': 'Like', '评论你的看法': 'Tell us what you think', '收藏慢慢看': 'Save for later', '增长实验笔记': 'Growth Lab Notes',
  '一起把这事聊明白': 'Let’s Talk It Through', '每周三晚 8 点更新': 'New episodes Wednesdays at 8 PM', '@纸上谈': '@PaperTalk',
  '把复杂的讲简单': 'Make the Complex Simple', '第 12 期 · 通勤路上听': 'Episode 12 · On the Commute', '@奶咖笔记': '@LatteNotes',
  '今晚的三道思考题': 'Three Questions for Tonight', '慢慢想 · 不着急': 'Take your time', '@晚自习': '@EveningStudy',
  '这周的\n灵感清单': 'Ideas for\nThis Week', '剪贴板 · 每周五见': 'The Clipboard · Every Friday',
  '今天讲一段旧闻': 'A Story from the Past', '卷二 · 市井篇': 'Volume 2 · City Stories', '说书': 'Tale',
  '记住这一页': 'Save This Page', '10 分钟讲完 · 建议收藏': 'Ten-minute guide · Save for later', '@便签君': '@StickyNotes',
  '把目标拆成点': 'Break Goals into Steps', '第 03 期 · 拆解合集': 'Episode 03 · Step by Step', '@点阵手帐': '@DotJournal',
  '旧物新说': 'Old Objects, New Stories', '@牛皮纸研究所': '@KraftPaperLab', '本周面对面': 'Face to Face This Week', '@奶油相册': '@CreamAlbum',
  '每晚': 'Nightly', '上课': 'Study', '整理': 'Review', '讲义': 'Notes', '考取': 'Earn', '证书': 'Certificate',
  '每晚上课 1 小时': 'Study for 1 hour each night', '每周整理 2 份讲义': 'Review 2 sets of notes each week', '4 个月考取新证书': 'Earn a new certificate in 4 months',
};

const tags: Record<string, string> = {
  '竖屏': 'Vertical', '自媒体': 'Social video', '花字': 'Kinetic text', '口播': 'Talking head',
};
const hasHan = (value: string) => /\p{Script=Han}/u.test(value);
const labelFor = (key: string) => key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/[_-]/g, ' ').replace(/^./, letter => letter.toUpperCase());

function translateDefault(value: unknown, key: string, type?: string): unknown {
  if (typeof value !== 'string' || !hasHan(value) || type === 'select') return value;
  return sampleText[value] ?? labelFor(key);
}

export function englishTemplate(template: Tpl): Tpl {
  const name = names[template.name] ?? template.name;
  const schema = template.propSchema ?? [];
  return {
    ...template,
    name,
    description: template.description && hasHan(template.description)
      ? template.description.includes('1拍三') ? template.description.replace('1拍三', 'in three beats') : `Editable ${name} template.`
      : template.description,
    tags: template.tags?.map(tag => tags[tag] ?? tag).filter(tag => !hasHan(tag)),
    props: Object.fromEntries(Object.entries(template.props ?? {}).map(([key, value]) =>
      [key, translateDefault(value, key, schema.find(spec => spec.key === key)?.type)])),
    propSchema: schema.map(spec => ({
      ...spec,
      label: spec.label && hasHan(spec.label) ? labelFor(spec.key) : spec.label,
      defaultValue: translateDefault(spec.defaultValue, spec.key, spec.type),
      options: spec.options?.map((option, index) => {
        const label = typeof option === 'string' ? option : option.label;
        if (!hasHan(label)) return option;
        const value = typeof option === 'string' ? option : option.value;
        return {value, label: sampleText[label] ?? tags[label] ?? (hasHan(value) ? `Option ${index + 1}` : labelFor(value))};
      }),
    })),
  };
}
