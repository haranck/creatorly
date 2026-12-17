export function EmptyState({ icon: Icon, title, description, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] px-6 py-12 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E0D6] bg-[#F7F4ED] text-[#171717]">
          <Icon size={22} />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#171717]">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-[#8A877F]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
