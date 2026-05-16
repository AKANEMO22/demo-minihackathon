const { app, BrowserWindow, ipcMain, globalShortcut } = require('electron');
const path = require('path');
const { startBlocker, stopBlocker, getLastSeenVideo } = require('./blocker.cjs');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { exec } = require('child_process');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Force it to stay on top
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  // Load the Vite app
  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Prevent closing with Alt+F4
  mainWindow.on('close', (e) => {
    // We only allow close via the Dev Exit IPC
    if (!app.isQuiting) {
      e.preventDefault();
    }
  });

  // Block basic escape keys (optional, kiosk usually handles it)
  globalShortcut.register('CommandOrControl+W', () => {
    console.log('Ctrl+W is blocked');
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
const GEMINI_API_KEY = 'AIzaSyD4PkneZ_2tyOSYSEwXO9e_0ydWKeA2MLY';

ipcMain.on('start-focus', (event) => {
  startBlocker(mainWindow, GEMINI_API_KEY);
});

ipcMain.on('stop-focus', () => {
  stopBlocker();
});

ipcMain.on('exit-app', () => {
  stopBlocker();
  app.isQuiting = true;
  app.quit();
});

ipcMain.handle('chat-with-ai', async (event, msg, apiKey, history = [], isFocusActive = false) => {
  if (!apiKey) {
    return "Lỗi: Chưa có Gemini API Key.";
  }
  
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
    });
    
    const formattedHistory = history.map(h => ({
      role: h.role === 'ai' ? 'model' : 'user',
      parts: [{ text: h.text }]
    }));

    // Build context from blocker monitor
    const lastVideo = getLastSeenVideo();
    let monitoringContext = "";
    if (lastVideo) {
      const status = lastVideo.decision === 'block' ? 'đã chặn (nội dung giải trí)' : 'đã cho phép (nội dung học tập)';
      monitoringContext = `\n\n[Dữ liệu giám sát màn hình]: Video YouTube gần đây: "${lastVideo.title}" - ${status} lúc ${lastVideo.time}. Hãy trả lời thắng thắn nếu người dùng hỏi bạn biết gì.`;
    }

    // Focus mode guard: refuse entertainment requests
    const focusGuard = isFocusActive
      ? `\n\n[QUY TẮc QUAN TRỌNG - CHẾ ĐỘ TẬP TRUNG ĐANG BẬT]: Người dùng hiện đang trong chế độ tập trung. BẠN TUYỆT ĐỐI KHÔNG được mở các trang giải trí (YouTube, mạng xã hội, game...) cho dù người dùng có yêu cầu hay đưa ra lý do gì. Không bao giờ chèn tag [OPEN:...] đến các website giải trí. Nếu người dùng yêu cầu, hãy nhẹ nhàng nhắc họ rằng chế độ tập trung đang bật và khưyến khích quay lại công việc.`
      : "";

    const systemText = `Bạn là trợ lý ảo hỗ trợ công việc trên máy tính. Trả lời ngắn gọn, thân thiện. BẠN CÓ QUYỀN MỞ ỨNG DỤNG/TRANG WEB trên Windows. Các lệnh hợp lệ: chrome, code, explorer, notepad, https://www.youtube.com. Chèn \`[OPEN:lệnh]\` vào câu trả lời khi được yêu cầu mở. Ví dụ: mở chrome \`[OPEN:chrome]\`, mở youtube \`[OPEN:https://www.youtube.com]\`.${focusGuard}${monitoringContext}`;

    const chat = model.startChat({
      history: formattedHistory,
      systemInstruction: { role: 'system', parts: [{ text: systemText }] }
    });

    const result = await chat.sendMessage(msg);
    let responseText = result.response.text();
    
    const openMatch = responseText.match(/\[OPEN:([^\]]+)\]/);
    if (openMatch) {
      const appName = openMatch[1].trim();
      console.log(`[AI Command] Opening: ${appName}`);
      exec(`start ${appName}`, (err) => {
        if (err) console.error(`Failed to start ${appName}:`, err);
      });
      responseText = responseText.replace(/\[OPEN:[^\]]+\]/g, '').trim();
    }
    
    return responseText;
  } catch (err) {
    console.error("Gemini API Error:", err);
    return "Lỗi kết nối Gemini API: " + err.message;
  }
});

  
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
      systemInstruction: {
        role: "system",
        parts: [{ text: "Bạn là trợ lý ảo hỗ trợ công việc trên máy tính. Trả lời ngắn gọn, thân thiện. BẠN CÓ QUYỀN MỞ ỨNG DỤNG/TRANG WEB trên Windows. Danh sách lệnh an toàn: chrome, code, explorer, notepad, youtube. Nếu người dùng yêu cầu mở ứng dụng/trang web, hãy chèn chuỗi `[OPEN:tên_lệnh]` vào câu trả lời. Ví dụ mở chrome: `[OPEN:chrome]`, mở vscode: `[OPEN:code]`, mở youtube: `[OPEN:https://www.youtube.com]`. Lệnh sẽ được chạy qua CMD `start <lệnh>`." }]
      }
    });
    
    const formattedHistory = history.map(h => ({
      role: h.role === 'ai' ? 'model' : 'user',
      parts: [{ text: h.text }]
    }));

    // Bổ sung thông tin video đang xem vào context cho chatbot
    const lastVideo = getLastSeenVideo();
    let monitoringContext = "";
    if (lastVideo) {
      const status = lastVideo.decision === 'block'
        ? `đã chặn vì đây là nội dung giải trí`
        : `đã cho phép vì đây là nội dung học tập`;
      monitoringContext = `\n\n[Dữ liệu hệ thống giám sát màn hình - chỉ bạn biết]: Video YouTube gần đây nhất được phát hiện: "${lastVideo.title}" - Hệ thống ${status} lúc ${lastVideo.time}. Nếu người dùng hỏi về việc bạn có biết họ đang xem gì không, hãy trả lời đủng thắn dựa vào thông tin này.`;
    }

    const systemText = `Bạn là trợ lý ảo hỗ trợ công việc trên máy tính. Trả lời ngắn gọn, thân thiện. BẠN CÓ QUYỀN MỞ ỨNG DỤNG/TRANG WEB trên Windows. Danh sách lệnh an toàn: chrome, code, explorer, notepad, youtube. Nếu người dùng yêu cầu mở ứng dụng/trang web, hãy chèn chuỗi \`[OPEN:tên_lệnh]\` vào câu trả lời. Ví dụ mở chrome: \`[OPEN:chrome]\`, mở vscode: \`[OPEN:code]\`, mở youtube: \`[OPEN:https://www.youtube.com]\`. Lệnh sẽ được chạy qua CMD.${monitoringContext}`;

    const chat = model.startChat({
      history: formattedHistory,
      systemInstruction: { role: 'system', parts: [{ text: systemText }] }
    });

    const result = await chat.sendMessage(msg);
    let responseText = result.response.text();
    
    const openMatch = responseText.match(/\[OPEN:([^\]]+)\]/);
    if (openMatch) {
      const appName = openMatch[1].trim();
      console.log(`[AI Command] Opening app: ${appName}`);
      exec(`start ${appName}`, (err) => {
        if (err) console.error(`Failed to start ${appName}:`, err);
      });
      responseText = responseText.replace(/\[OPEN:[^\]]+\]/g, '').trim();
    }
    
    return responseText;
  } catch (err) {
    console.error("Gemini API Error:", err);
    return "Lỗi kết nối Gemini API: " + err.message;
  }
});
