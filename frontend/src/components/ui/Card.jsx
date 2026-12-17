export function Card({ children, className = '', padding = 'p-6 sm:p-8' }) {
  return (
    <div
      className={`rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] shadow-[0_1px_3px_rgba(23,23,23,0.04),0_10px_30px_rgba(23,23,23,0.03)] ${padding} ${className}`}
    >
      {children}
    </div>
  );
}
