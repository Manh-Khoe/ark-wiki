from ultralytics import YOLO
import os

# 1. Lấy đường dẫn của chính thư mục chứa file code này (thư mục python_bot)
current_dir = os.path.dirname(os.path.abspath(__file__))

# 2. Ghép đường dẫn để tìm chính xác file model và file ảnh
model_path = os.path.join(current_dir, "ark_model.pt")
image_path = os.path.join(current_dir, "test_image.jpg")

print(f"Đang tải model từ: {model_path}")
print(f"Đang phân tích ảnh: {image_path}...\n")

# 3. Chạy model AI
try:
    model = YOLO(model_path)
    results = model(image_path, conf=0.15) # Hạ ngưỡng tự tin xuống 15%
    result = results[0]

    print(f"-> Tìm thấy {len(result.boxes)} đối tượng trong ảnh.")
    
    # Hiển thị ảnh kết quả lên màn hình
    result.show()

    # Tùy chọn: Lưu ảnh lại vào chính thư mục python_bot
    output_path = os.path.join(current_dir, "result_image.jpg")
    result.save(filename=output_path)
    print(f"Đã lưu ảnh phân tích tại: {output_path}")

except Exception as e:
    print(f"Có lỗi xảy ra: {e}")