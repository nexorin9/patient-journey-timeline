/**
 * 模板模块 - HTML 时间线模板
 */
import fs from 'fs';
import path from 'path';

// 读取 timeline.html 模板内容
const templatePath = path.join(__dirname, 'timeline.html');
const timelineTemplate = fs.readFileSync(templatePath, 'utf-8');

export { timelineTemplate };
