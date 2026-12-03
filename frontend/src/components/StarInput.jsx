// clickable row of 5 stars for picking a score
export default function StarInput({ label, value, onChange }) {
  return (
    <div className="flex items-center gap-4">
      <span className="text-3xl">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={n <= value ? "text-orange" : "text-gray-300 hover:text-orange/60"}
          >
            ★
          </button>
        ))}
      </span>
      <span className="text-lg text-gray-700">{label}</span>
    </div>
  );
}
