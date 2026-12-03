// square image slot. real images will come from the cloud storage bucket;
// until that exists we just show the file name (or "no photo")
export default function PhotoTile({ filepath, className = "h-28 w-40" }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-xl bg-gray-200 p-2 text-center text-sm text-gray-500 ${className}`}>
      {filepath ? filepath.split("/").pop() : "No photo"}
    </div>
  );
}
