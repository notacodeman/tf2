// Dates are plain days ("2009-10-29"), so they're formatted in UTC to keep them from shifting by time zone.
const format = (options) => {
  const formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (day) => formatter.format(new Date(day));
};

export const longDate = format({ year: "numeric", month: "long", day: "numeric" });
export const shortDate = format({ month: "short", day: "numeric" });
