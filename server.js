// -----------------------------------------------------------------------------
// Backend Server cho Hệ Thống Quản Lý Đơn Hàng (Nâng cấp với MongoDB)
// Công nghệ: Node.js, Express.js, Socket.IO, Mongoose
// Nhiệm vụ:
// 1. Kết nối tới cơ sở dữ liệu MongoDB.
// 2. Định nghĩa cấu trúc (Schema) cho đơn hàng.
// 3. Sử dụng API để lưu đơn hàng mới và lấy danh sách đơn hàng (có lọc theo ngày).
// 4. Gửi thông báo real-time khi có đơn hàng mới.
// -----------------------------------------------------------------------------

// --- 1. IMPORT CÁC THƯ VIỆN CẦN THIẾT ---
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config(); // Để đọc file .env

// --- 2. KHỞI TẠO SERVER ---
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

// --- 3. CẤU HÌNH MIDDLEWARE ---
app.use(express.json());
app.use(cors());

// --- 4. KẾT NỐI TỚI CƠ SỞ DỮ LIỆU MONGODB ---
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("Kết nối tới MongoDB thành công!"))
  .catch(err => console.error("Lỗi kết nối MongoDB:", err));

// --- 5. ĐỊNH NGHĨA CẤU TRÚC DỮ LIỆU (SCHEMA) VÀ MODEL ---
const orderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  data: {
    customer: { name: String, email: String, phone: String },
    shipping: { address: String, city: String },
    items: [{ name: String, quantity: Number, price: Number }]
  },
  receivedAt: { type: Date, default: Date.now },
  status: { type: String, default: 'Mới' }
});

const Order = mongoose.model('Order', orderSchema);


// --- 6. ĐỊNH NGHĨA CÁC API ENDPOINTS (ĐÃ CẬP NHẬT) ---

/**
 * @route   GET /api/orders
 * @desc    Lấy danh sách đơn hàng, có thể lọc theo ngày
 * @access  Public
 */
app.get('/api/orders', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = {};

    // Nếu có ngày bắt đầu và kết thúc, thêm điều kiện lọc vào query
    if (startDate && endDate) {
      console.log(`Yêu cầu GET /api/orders: Lọc đơn hàng từ ${startDate} đến ${endDate}.`);
      filter.receivedAt = {
        $gte: new Date(startDate), // Lớn hơn hoặc bằng ngày bắt đầu
        $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) // Nhỏ hơn hoặc bằng cuối ngày kết thúc
      };
    } else {
      console.log("Yêu cầu GET /api/orders: Lấy toàn bộ danh sách đơn hàng.");
    }
    
    const allOrders = await Order.find(filter).sort({ receivedAt: -1 });
    res.json(allOrders);
  } catch (err) {
    console.error("Lỗi khi lấy đơn hàng:", err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

/**
 * @route   POST /api/orders
 * @desc    Tạo một đơn hàng mới và lưu vào MongoDB
 * @access  Public
 */
app.post('/api/orders', async (req, res) => {
  console.log("Yêu cầu POST /api/orders: Nhận được dữ liệu đơn hàng mới.");

  try {
    const orderData = req.body;

    if (!orderData.customer || !orderData.items) {
      return res.status(400).json({ msg: 'Dữ liệu không hợp lệ.' });
    }

    const lastOrder = await Order.findOne().sort({ receivedAt: -1 });
    let newOrderIdNumber = 1;
    if (lastOrder && lastOrder.orderId) {
      const lastIdNumber = parseInt(lastOrder.orderId.split('-')[1]);
      newOrderIdNumber = lastIdNumber + 1;
    }

    const newOrder = new Order({
      orderId: `DH-${newOrderIdNumber}`,
      data: orderData,
    });

    const savedOrder = await newOrder.save();
    console.log(`Đã lưu đơn hàng mới vào DB: ${savedOrder.orderId}`);

    io.emit('new_order', savedOrder);
    console.log(`Đã phát thông báo 'new_order' cho đơn hàng ${savedOrder.orderId}`);

    res.status(201).json({
      success: true,
      message: 'Đã nhận và lưu đơn hàng thành công!',
      order: savedOrder
    });

  } catch (err) {
    console.error("Lỗi khi lưu đơn hàng:", err);
    res.status(500).json({ msg: 'Lỗi server khi lưu đơn hàng' });
  }
});


// --- 7. LẮNG NGHE KẾT NỐI TỪ CLIENT (SOCKET.IO) ---
io.on('connection', (socket) => {
  console.log(`Một người dùng đã kết nối: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`Người dùng đã ngắt kết nối: ${socket.id}`);
  });
});


// --- 8. KHỞI ĐỘNG SERVER ---
server.listen(PORT, () => {
  console.log(`Backend server đang chạy tại http://localhost:${PORT}`);
  console.log("----------------------------------------------------");
  console.log("Hệ thống đã sẵn sàng nhận đơn hàng và lưu vào MongoDB!");
});