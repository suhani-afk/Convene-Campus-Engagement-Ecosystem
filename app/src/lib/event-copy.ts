export function eventDescription(description = "") {
  return description.replace(
    /^Fictional demo event focused on /i,
    "A campus event focused on ",
  );
}
