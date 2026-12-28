# Cưỡi Khủng Long

Trò chơi trên trình duyệt: bạn cưỡi khủng long và điều khiển nó bằng cả cơ thể trước webcam (hoặc bằng bàn phím). Có 11 vùng, 18 loài để gặp, 16 thú cưỡi và 7 bộ da cho mỗi con.

## Chạy

Cần Node.js 20.19 trở lên và một trình duyệt mới có WebGL 2 (nên dùng Chrome hoặc Edge).

```sh
npm install
npm run dev       # http://localhost:5180
npm test          # kiểm tra luật chơi, địa hình và nhận diện động tác
npm run build     # bản phát hành trong dist/
npm run preview   # chạy thử dist/ tại http://localhost:5181
```

`dist/` là trang tĩnh, đặt lên máy chủ web nào cũng được. Trình duyệt chỉ cho dùng camera trên `https` hoặc `localhost`.

## Điều khiển

| Hành động | Camera | Bàn phím |
| --- | --- | --- |
| Rẽ trái, phải; chọn đường ở ngã rẽ | Nghiêng người | `←` `→` hoặc `A` `D` |
| Nhảy | Nhảy lên (ngồi: nhổm người hoặc nhún vai thật nhanh) | `Phím cách` |
| Cúi | Cúi hoặc khuỵu gối | `Shift` hoặc `S` |
| Đập cánh, cất cánh | Giơ hai tay rồi quạt mạnh xuống | `Phím cách` |
| Lượn | Dang thẳng hai tay, giữ yên | `G` |
| Bay lên, bay xuống | Đang lượn: nâng tay, hạ tay | `↑` `↓` hoặc `W` `S` |
| Kỹ năng của thú cưỡi | Chụm hai bàn tay trước ngực | `E` |
| Chọn nút (tạm dừng, kết quả) | Đưa một tay sang ngang; giơ hai tay để đồng ý | Phím mũi tên, `Enter` |
| Tạm dừng | | `Esc` hoặc `P` |

## Hai chế độ

**Phiêu lưu**: ba trái tim, bốn vùng (mỗi vùng hơn hai phút) rồi về tổ. Trúng đòn nào cũng mất một tim. Cuối mỗi vùng là một ngã rẽ, hai bên là hai vùng ngẫu nhiên; nghiêng người để chọn. Tới một vùng lần đầu là mở khóa vùng đó trên bản đồ. Đường có nhiều vật cản và hiểm nguy (T. rex chặn đường, đá lăn, cây đổ, băng nứt…). Nhặt thịt hoặc hoa quả, ăn mồi, húc đổ vật chắn và chui qua vòng gió đều hồi nửa trái tim. Tường cây, đá, băng chắn kín đường thì chỉ kỹ năng mới phá được: chụm hai tay (hoặc phím E). Chưa phá thì con vật đứng chờ trước tường.

**Bất tận**: thong thả ngắm cảnh, không mất tim, đi mãi trong các vùng đã mở. Vòng gió, mồi và vật húc đổ đều cho xu. Bấm Tạm dừng rồi Kết thúc chuyến đi để xem kết quả.

Xu cổ nhặt ở cả hai chế độ, dùng trong **Vườn thú cưỡi** để mua thú cưỡi và bộ da. Vườn cũng là nơi ngắm những con đã mua. Dực Long Không Răng và Thằn Lằn Cổ Rắn có sẵn từ đầu. Mỗi vùng nhận những con chạy, bay hoặc bơi được ở đó, và mỗi con có một kỹ năng riêng (`src/mounts.js`, `src/skins.js`).

Lúc đầu chỉ xuất phát được từ Sông Rừng Rậm; vùng chưa mở hiện dấu hỏi. Mở thẳng một vùng đã mở khóa bằng link: thêm `?biome=volcano`.

Link `/voigau` mở sẵn mọi vùng, thú cưỡi và bộ da, không cần xu. Chế độ này dùng file lưu riêng, nên xu và đồ đã mua ở bản thường giữ nguyên.

## Menu

Menu là vách một hang đá, nhìn ra Vườn thú cưỡi. Mỗi 9 giây máy quay sang một con khác, thứ tự xáo lại mỗi lần mở trang; bấm bảng tên để xem con đó trong vườn. Thằn lằn bay không có trong vòng này vì dáng đứng gập cánh không đẹp. Máy bật giảm chuyển động thì chỉ hiện một con. Chữ đẽo đá là font tự tạo: `python3 tools/font.py` ghi lại `src/ui/fonts/hewn.woff2`.

## Ngôn ngữ

Mặc định là tiếng Anh. Người mở trò chơi từ Việt Nam thấy tiếng Việt: Vercel nhận ra quốc gia theo địa chỉ IP, luật trong `vercel.json` trả về `vi.html` thay cho `en.html`. Người chơi đổi ngôn ngữ bằng nút ở góc trên menu chính; lựa chọn được nhớ trong trình duyệt và thắng quốc gia. Link `?lang=vi` hoặc `?lang=en` thắng tất cả. Trên máy của bạn không có Vercel nên mặc định luôn là tiếng Anh. Hai bản dịch nằm cạnh nhau trong mã nguồn: `tr('Jump', 'Nhảy')` (`src/lang.js`). Trang `/admin` luôn là tiếng Việt.

Tiêu đề, mô tả và ảnh xem trước khi chia sẻ link cũng có hai bản. `index.html` viết tiếng Anh, phần tiếng Việt nằm trong `tools/pages.js`; `npm run build` tạo ra cả hai trang. Facebook và các mạng khác đọc link từ máy chủ của họ, thường ở ngoài Việt Nam, nên link trần cho bản tiếng Anh. Muốn bản xem trước tiếng Việt, chia sẻ `https://go-dino.vercel.app/?lang=vi`; người chơi tiếng Việt chép link trên thanh địa chỉ là đã có sẵn phần này.

## Đặt camera

- Đặt camera ngang ngực, nhìn thẳng. Đứng cách chừng 2 mét, thấy từ đầu tới gối. Khi ngồi, để thấy đầu, vai và hai tay.
- Dang hai tay thử: bàn tay phải còn trong khung hình. Nếu quá gần, trò chơi sẽ nhắc bạn lùi lại.
- Để đèn phía trước mặt, tránh cửa sổ sáng sau lưng. Dọn trống chừng 1,5 mét quanh chỗ đứng.
- Có người đi ngang không sao: trò chơi theo người đang chơi. Người khác chỉ thế chỗ được khi người chơi đã rời khung hình ba giây. Lúc căn tư thế, ai đứng giữa khung hoặc giơ hai tay sẽ cầm lái.
- Điều khiển bị lệch: bấm `Esc`, chọn **Căn lại tư thế**.

## Quyền riêng tư

Hình từ camera được xử lý ngay trên máy, trong bộ nhớ, không lưu và không gửi đi đâu. Điểm số và bộ sưu tập nằm trong `localStorage` của trình duyệt.

Bản trên Vercel đếm lượt xem trang bằng [Vercel Web Analytics](https://vercel.com/docs/analytics/privacy-policy), không dùng cookie. Trò chơi cũng gửi số liệu ẩn danh về máy chủ của chính nó: một mã ngẫu nhiên cho mỗi trình duyệt, giờ chơi, thời lượng, vùng đất, thú cưỡi, kiểu chơi, cách điều khiển, điểm, xu, số lần va chạm, những gì đã mở khóa, độ mượt, thời gian tải và máy có cảm ứng hay không. Không gửi hình camera, tư thế, tên hay địa chỉ IP. Trình duyệt bật Global Privacy Control thì không gửi gì.

## Trang số liệu

`/admin` cho xem lượt chơi, giờ chơi, vùng đất, thú cưỡi, lịch sử mở khóa, cách điều khiển… theo ngày, tuần, tháng hoặc từ đầu (giờ Việt Nam). Cần hai thứ trên Vercel, thêm xong thì deploy lại:

1. Một database Upstash Redis nối với project (tự thêm `KV_REST_API_URL`, `KV_REST_API_TOKEN`).
2. Biến môi trường `ADMIN_KEY`, từ 12 ký tự. Đổi mật khẩu thì mọi nơi đang đăng nhập đều bị đăng xuất.

Chạy trên máy: `npm run dev`, mở `http://localhost:5180/admin/`, mật khẩu `xem-thu-tren-may`. Số liệu ở đó là số giả, chỉ nằm trong bộ nhớ.

## Giấy phép tài nguyên

- Cây, đá, bề mặt và bầu trời: [Poly Haven](https://polyhaven.com), CC0.
- Khủng long, yên cương và các loài cây còn lại: dựng riêng cho dự án bằng Blender (`tools/blender/`).
- Âm thanh: dựng bằng công cụ earshot từ các bản thu thuộc phạm vi công cộng (`src/audio/build.py`).
- Nhận diện tư thế: [MediaPipe](https://github.com/google-ai-edge/mediapipe) Pose Landmarker Lite, Apache 2.0. Đồ hoạ: [three.js](https://threejs.org), MIT.

Ảnh trong bản đồ và bộ sưu tập chụp từ chính trò chơi. Chụp lại khi cảnh thay đổi (cần `npm run dev` đang chạy): `npm run stills`.
