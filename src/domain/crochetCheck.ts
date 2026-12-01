import { crochetize, describeRound, sphereCounts } from './crochetize';
import { toMesh, uvSphere } from './mesh';
import { sculptFromPrompt } from './sculpt';
import { estimateYarn } from './content';

/**
 * 这些检查对照的是公开流传的中文圈织写法：
 * 魔法环起针、每圈均匀加减针、按部件分步、换色写在圈与圈之间、最后写缝合。
 * 小红书上的「钩织图解 / 圈织教程」步骤图也常用这套结构。
 * 这里没有抓取或使用小红书站内的私有数据。
 */
export function crochetHabitIssues(): string[] {
  const issues: string[] = [];
  const complain = (cond: boolean, message: string) => {
    if (!cond) issues.push(message);
  };

  const sphere = sphereCounts(8, 0.4);
  complain(sphere[0] === 6, '球体应从 6 针起');
  complain(sphere.includes(12) && sphere.includes(18), '球体应有 12、18 这类均匀加针');
  complain(sphere[sphere.length - 1] === 6, '球体应收回 6 针');
  complain(hasPlainAndDecrease(sphere), '球体应有平针和减针');

  complain(describeRound(null, 6, true) === '魔法环起 6 针短针', describeRound(null, 6, true));
  complain(describeRound(6, 12, false).includes('每针加 1'), describeRound(6, 12, false));
  complain(describeRound(12, 18, false).includes('共 18 针'), describeRound(12, 18, false));

  for (const example of goldenExamples()) {
    const plan = crochetize(example.parts, example.colors, example.size, 4);
    const text = plan.pattern;
    complain(text.includes('魔法环起'), `${example.name} 缺少魔法环`);
    complain(/均匀加|每针加 1|短针，加 1/.test(text), `${example.name} 缺少均匀加针`);
    for (const title of example.titles) complain(text.includes(title), `${example.name} 缺少部件 ${title}`);
    complain(text.includes('缝合') || text.includes('组装'), `${example.name} 缺少缝合`);
    complain(sequenceOk(plan.rounds.map((round) => round.count)), `${example.name} 针数不可钩 ${plan.rounds.map((round) => round.count).join(',')}`);
    const colors = plan.rounds.map((round) => round.color);
    for (let i = 1; i < plan.rounds.length; i++) {
      if (colors[i] !== colors[i - 1]) complain(plan.rounds[i].line.includes('换色'), `${example.name} 换色没有写在圈的交界`);
    }
    const meters = estimateYarn(plan.lengthCm, 'sport').meters;
    const stitches = plan.rounds.reduce((sum, round) => sum + round.count, 0);
    const pitch = 0.5;
    const low = (stitches * pitch * 0.25) / 100;
    const high = (stitches * pitch * 3) / 100;
    complain(meters > 0 && meters >= low && meters <= high, `${example.name} 用线 ${meters.toFixed(1)} 米不在 ${low.toFixed(1)}-${high.toFixed(1)}`);
    complain(plan.rounds.every((round) => round.count >= 6), `${example.name} 出现过小针数`);
  }
  return issues;
}

function hasPlainAndDecrease(counts: number[]): boolean {
  let plain = false;
  let down = false;
  for (let i = 1; i < counts.length; i++) {
    if (counts[i] === counts[i - 1]) plain = true;
    if (counts[i] < counts[i - 1]) down = true;
  }
  return plain && down;
}

function sequenceOk(counts: number[]): boolean {
  if (!counts.length || counts.some((count) => count < 6)) return false;
  for (let i = 1; i < counts.length; i++) {
    const cap = Math.max(6, counts[i - 1]);
    if (Math.abs(counts[i] - counts[i - 1]) > cap) return false;
  }
  return true;
}

function goldenExamples() {
  const bear = sculptFromPrompt('一只小熊挂件');
  const bag = sculptFromPrompt('奶油兔耳圆包');
  const ball = [toMesh('ball', '圆球', 'body', uvSphere(8, 12))];
  return [
    { name: '小熊挂件', parts: bear.parts, colors: bear.palettes[0].colors, size: 12, titles: ['头', '身体', '左耳', '右耳', '鼻子', '挂环'] },
    { name: '兔耳圆包', parts: bag.parts, colors: bag.palettes[0].colors, size: 12, titles: ['包身', '包带', '左耳', '右耳'] },
    { name: '圆球', parts: ball, colors: { ball: '#f4e3c8' }, size: 8, titles: ['圆球'] },
  ];
}
