export function LocalDateTime({ value }: { value: Date | string }) {
  const date = typeof value === "string" ? new Date(value) : value;

  return (
    <time dateTime={date.toISOString()}>
      {date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })}
    </time>
  );
}
