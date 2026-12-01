// Tien (F5): seed không tạo audio — không gọi Google TTS và không cần GCS khi nạp dữ liệu mẫu.
// MP3 của một chương được sinh khi có người bấm Nghe lần đầu, hoặc admin tạo trước ở /admin/audio;
// các lần nghe sau dùng lại file đó (xem docs/F5-audio.md).
export default async function seedAudio(_prisma) {}
