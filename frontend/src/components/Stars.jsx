// read-only row of 5 stars, filled up to the (rounded) value
export default function Stars({ value, size = "text-xl" }) {
  const filled = Math.round(value ?? 0);
  return (
    <span className={size}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= filled ? "text-orange" : "text-gray-300"}>★</span>
      ))}
    </span>
  );
}
