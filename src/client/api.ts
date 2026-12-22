// Swapping a join link's token for a session cookie.
export const exchangeToken = async (token: string): Promise<boolean> => {
  const res = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }), credentials: "same-origin" });
  return res.ok;
};
