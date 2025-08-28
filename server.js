// -----------------------------------------------------------------------------
// Backend Server cho Hệ Thống Quản Lý Đơn Hàng
// Công nghệ: Node.js, Express.js, Socket.IO
// Nhiệm vụ:
// 1. Tạo API endpoint (/api/orders) để nhận đơn hàng mới.
// 2. Lưu trữ đơn hàng (hiện tại dùng mảng trong bộ nhớ để giả lập database).
// 3. Sử dụng Socket.IO để gửi thông báo real-time đến frontend quản lý.
// -----------------------------------------------------------------------------

// --- 1. IMPORT CÁC THƯ VIỆN CẦN THIẾT ---
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');

// --- 2. KHỞI TẠO SERVER ---
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Cho phép tất cả các domain khác có thể kết nối tới
    methods: ["GET", "POST"]
  }
});

const PORT = 3000; // Cổng mà server sẽ chạy

// --- 3. CẤU HÌNH MIDDLEWARE ---
// Middleware để server có thể đọc được dữ liệu JSON từ request
app.use(express.json());
// Middleware để cho phép các trang web khác (ví dụ trang checkout) có thể gọi tới API này
app.use(cors());


// --- 4. GIẢ LẬP DATABASE ---
// Trong một ứng dụng thực tế, bạn sẽ kết nối tới MongoDB hoặc một database khác ở đây.
// Để đơn giản, chúng ta sẽ dùng một mảng để lưu trữ các đơn hàng.
let orders = [];
let orderCounter = 1; // Để tạo ID đơn hàng duy nhất

console.log("Khởi tạo database giả lập thành công.");


// --- 5. ĐỊNH NGHĨA CÁC API ENDPOINTS ---

/**
 * @route   GET /api/orders
 * @desc    Lấy danh sách tất cả đơn hàng đã có
 * @access  Public
 */
app.get('/api/orders', (req, res) => {
  console.log("Yêu cầu GET /api/orders: Lấy danh sách đơn hàng.");
  // Sắp xếp để đơn hàng mới nhất luôn ở trên cùng
  const sortedOrders = [...orders].reverse();
  res.json(sortedOrders);
});

/**
 * @route   POST /api/orders
 * @desc    Tạo một đơn hàng mới
 * @access  Public
 */
app.post('/api/orders', (req, res) => {
  console.log("Yêu cầu POST /api/orders: Nhận được dữ liệu đơn hàng mới.");
  
  // Lấy dữ liệu từ body của request mà trang checkout gửi lên
  const orderData = req.body;

  // Kiểm tra dữ liệu cơ bản (trong thực tế sẽ kiểm tra kỹ hơn)
  if (!orderData.customer || !orderData.items) {
    console.error("Lỗi: Dữ liệu đơn hàng không hợp lệ.");
    return res.status(400).json({ msg: 'Dữ liệu không hợp lệ, vui lòng cung cấp thông tin khách hàng và sản phẩm.' });
  }

  // Tạo một đối tượng đơn hàng mới hoàn chỉnh
  const newOrder = {
    id: `DH-${orderCounter++}`, // Tạo ID duy nhất cho đơn hàng
    data: orderData,
    receivedAt: new Date().toISOString(), // Thêm dấu thời gian
    status: 'Mới' // Thêm trạng thái mặc định
  };

  // Lưu đơn hàng vào "database" của chúng ta
  orders.push(newOrder);
  console.log(`Đã lưu đơn hàng mới: ${newOrder.id} của khách hàng ${newOrder.data.customer.name}`);

  // --- PHẦN QUAN TRỌNG NHẤT: GỬI THÔNG BÁO REAL-TIME ---
  // Phát một sự kiện tên là 'new_order' tới tất cả các client (trang quản lý) đang kết nối
  // và gửi kèm dữ liệu của đơn hàng mới.
  io.emit('new_order', newOrder);
  console.log(`Đã phát thông báo 'new_order' cho đơn hàng ${newOrder.id}`);

  // Trả về phản hồi thành công cho trang checkout
  res.status(201).json({
    success: true,
    message: 'Đã nhận đơn hàng thành công!',
    order: newOrder
  });
});


// --- 6. LẮNG NGHE KẾT NỐI TỪ CLIENT (SOCKET.IO) ---
io.on('connection', (socket) => {
  console.log(`Một người dùng đã kết nối: ${socket.id}`);

  // Gửi lời chào hoặc thông tin ban đầu khi client kết nối
  socket.emit('welcome', 'Chào mừng bạn đến với hệ thống quản lý đơn hàng real-time!');

  // Lắng nghe sự kiện khi client ngắt kết nối
  socket.on('disconnect', () => {
    console.log(`Người dùng đã ngắt kết nối: ${socket.id}`);
  });
});


// --- 7. KHỞI ĐỘNG SERVER ---
server.listen(PORT, () => {
  console.log(`Backend server đang chạy tại http://localhost:${PORT}`);
  console.log("----------------------------------------------------");
  console.log("Hệ thống đã sẵn sàng nhận đơn hàng!");
});