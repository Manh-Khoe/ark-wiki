from roboflow import Roboflow
from ultralytics import YOLO

# Bắt buộc phải có khối này trên Windows để tránh lỗi đa luồng
if __name__ == '__main__':
    print("1. Đang kết nối Roboflow và tải Dataset...")
    rf = Roboflow(api_key="yKcbJi2tMicnWSWKWiBo")
    project = rf.workspace("strong-duong").project("ark-recode-gvg")
    version = project.version(1)
    dataset = version.download("yolov8")

    print("\n2. Đang khởi tạo mô hình YOLOv8 Nano...")
    model = YOLO('yolov8n.pt')

    print("\n3. Bắt đầu quá trình huấn luyện (Training)...")
    results = model.train(data=f"{dataset.location}/data.yaml", epochs=50, imgsz=640)
    
    print("\nHOÀN TẤT! AI đã học xong.")