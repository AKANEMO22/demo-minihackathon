const { exec } = require('child_process');
const { GoogleGenerativeAI } = require('@google/generative-ai');

let intervalId = null;
let targetWindow = null;
let apiKey = null;

// Cache kết quả phân loại để tránh gọi API nhiều lần cho cùng 1 video
const classifiedCache = new Map(); // videoTitle -> 'allow' | 'block'

// Lưu trữ video đang được xem gần đây nhất, để chatbot có thể tham chiếu
let lastSeenVideo = null; // { title, decision, time }
function getLastSeenVideo() { return lastSeenVideo; }

// STRICT REGEX: Khớp với "Tên Video - YouTube" hoặc "Tên Video - YouTube - Microsoft Edge" / "- Google Chrome"
// Group 1 = tên video, YouTube phải xuất hiện sau dấu - đầu tiên, có thể có browser name ở cuối
const VIDEO_TITLE_REGEX = /^(.{5,})\s*[-\u2013\u2014]\s*YouTube(?:\s*[-\u2013\u2014]\s*.+)?\s*$/i;

// Kiểm tra nhanh bằng keyword (tiết kiệm lần gọi API)
const eduKeywords = [
  'tutorial', 'course', 'lecture', 'learn', 'study', 'education', 'class',
  'bài giảng', 'hướng dẫn', 'học', 'lập trình', 'coding', 'react', 'javascript', 'python',
  'math', 'science', 'university', 'college', 'hackathon', 'how to', 'explained',
  'phần mềm', 'kỹ thuật', 'thiết kế', 'workshop', 'webinar', 'devops', 'machine learning',
  'deep learning', 'data science', 'algorithm', 'frontend', 'backend', 'fullstack'
];

async function classifyWithAI(videoTitle) {
  // Đã phân loại rồi thì dùng cache
  if (classifiedCache.has(videoTitle)) {
    return classifiedCache.get(videoTitle);
  }

  // Kiểm tra keyword nhanh trước
  const titleLower = videoTitle.toLowerCase();
  const quickAllow = eduKeywords.some(kw => titleLower.includes(kw));
  if (quickAllow) {
    classifiedCache.set(videoTitle, 'allow');
    return 'allow';
  }

  // Nếu không có API key thì chặn theo mặc định
  if (!apiKey) {
    classifiedCache.set(videoTitle, 'block');
    return 'block';
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const prompt = `Bạn là hệ thống phân loại nội dung video. Chỉ trả lời đúng 1 từ: "ALLOW" hoặc "BLOCK".

Quy tắc:
- ALLOW: video học thuật, lập trình, khoa học, kỹ năng công việc, bài giảng, hướng dẫn kỹ thuật, tin tức nghiêm túc.
- BLOCK: video giải trí, nhạc, phim, game, vlog, hài, thể thao, tin lá cải, MV, review sản phẩm tiêu dùng.

Tiêu đề video: "${videoTitle}"

Trả lời (chỉ 1 từ):`;

    const result = await model.generateContent(prompt);
    const answer = result.response.text().trim().toUpperCase();
    const decision = answer.startsWith('ALLOW') ? 'allow' : 'block';
    classifiedCache.set(videoTitle, decision);
    console.log(`[AI Classifier] "${videoTitle}" -> ${decision}`);
    return decision;
  } catch (e) {
    console.error('[AI Classifier Error]', e.message);
    // Khi lỗi API, cho phép xem (không phạt oan)
    classifiedCache.set(videoTitle, 'allow');
    return 'allow';
  }
}

function checkAndKill() {
  const psCommand = `powershell -NoProfile -OutputEncoding UTF8 -Command "$OutputEncoding = [Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-Process | Where-Object {$_.MainWindowTitle -match '\\S'} | Select-Object Name, MainWindowTitle, Id | ConvertTo-Json -Compress"`;

  exec(psCommand, { encoding: 'utf8' }, async (err, stdout) => {
    if (err || !stdout) return;
    try {
      let processes = JSON.parse(stdout);
      if (!Array.isArray(processes)) processes = [processes];

      for (const proc of processes) {
        if (!proc || !proc.MainWindowTitle) continue;

        const title = proc.MainWindowTitle.trim();

        // STRICT: Chỉ xử lý khi tiêu đề khớp đúng format "Tên Video - YouTube"
        const match = title.match(VIDEO_TITLE_REGEX);
        if (!match) continue; // Trang chủ, Studio, tab khác... -> bỏ qua hoàn toàn

        const videoName = match[1].trim();
        console.log(`[Smart Blocker] Đang xem: "${videoName}"`);

        // Ghi lại để chatbot biết
        lastSeenVideo = { title: videoName, decision: 'pending', time: new Date().toLocaleTimeString() };

        // Gọi AI phân loại
        const decision = await classifyWithAI(videoName);
        lastSeenVideo.decision = decision;

        if (decision === 'block') {
          console.log(`[Smart Blocker] Chặn giải trí: "${videoName}" (PID: ${proc.Id})`);
          exec(`taskkill /F /PID ${proc.Id}`);
          if (targetWindow && !targetWindow.isDestroyed()) {
            targetWindow.webContents.send('blocker-alert', { title: videoName });
          }
        } else {
          console.log(`[Smart Blocker] Cho phép học tập: "${videoName}"`);
        }
      }
    } catch (e) {
      console.error('[Blocker parse error]', e.message);
    }
  });
}

function startBlocker(win, key) {
  if (win) targetWindow = win;
  if (key) apiKey = key;
  if (!intervalId) {
    console.log('Started AI-powered focus blocker');
    intervalId = setInterval(checkAndKill, 4000);
  }
}

function stopBlocker() {
  if (intervalId) {
    console.log('Stopped focus blocker');
    clearInterval(intervalId);
    intervalId = null;
    classifiedCache.clear();
  }
}

module.exports = { startBlocker, stopBlocker, getLastSeenVideo };
