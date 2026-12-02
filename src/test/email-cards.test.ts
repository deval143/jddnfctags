import { beforeEach, describe, expect, it, vi } from "vitest";
import { orderSchema } from "@/lib/order-rules";
import { URL_PATTERN } from "@/lib/cards";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), eq: vi.fn(), limit: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (value: unknown) => value;
  const builder = {
    middleware: () => builder,
    inputValidator: (fn: typeof validate) => { validate = fn; return builder; },
    handler: (fn: (args: unknown) => unknown) => (args: { data?: unknown } = {}) => fn({ data: validate(args.data), context: { userId: "verified-user", supabase: { auth: { getUser: mocks.getUser }, from: () => ({ select: () => ({ eq: mocks.eq }) }) } } }),
  };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
import { activateCard, listMyCards } from "@/lib/cards.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { email: " Buyer@Gmail.com ", email_confirmed_at: "2026-12-02" } }, error: null });
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.eq.mockReturnValue({ order: () => ({ limit: mocks.limit }) });
  mocks.limit.mockResolvedValue({ data: [{ card_id: "TD84K2" }], error: null });
});
describe("email-owned cards", () => {
  it("normalizes checkout emails for approval assignment", () => {
    const result = orderSchema.parse({ product: "Google Review Card", quantity: 1, customerName: "Test Buyer", customerEmail: " Buyer@Gmail.com ", phone: "9876543210", shippingAddress: "123 Testing Street", city: "Delhi", state: "Delhi", pincode: "110001", utrNumber: "123456789012" });
    expect(result.customerEmail).toBe("buyer@gmail.com");
  });
  it("links verified email matches and reads only the signed-in user's cards", async () => {
    const cards = await listMyCards();
    expect(mocks.rpc).toHaveBeenCalledWith("claim_email_cards", { p_user_id: "verified-user", p_email: "buyer@gmail.com" });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-user");
    expect(cards).toEqual([{ card_id: "TD84K2" }]);
  });
  it("never claims cards using an unconfirmed email", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { email: "buyer@gmail.com", email_confirmed_at: null } }, error: null });
    await listMyCards();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("uses verified identity rather than caller-supplied email for activation", async () => {
    await activateCard({ data: { cardId: " td84k2 ", linkType: "Custom", targetUrl: "https://example.com/review" } });
    expect(mocks.rpc).toHaveBeenCalledWith("activate_owned_card", { p_card_id: "TD84K2", p_user_id: "verified-user", p_email: "buyer@gmail.com", p_link_type: "Custom", p_target_url: "https://example.com/review" });
  });
  it("reports rejected ownership instead of claiming success", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect((await activateCard({ data: { cardId: "TD84K2", linkType: "Custom", targetUrl: "https://example.com" } })).ok).toBe(false);
  });
  it("rejects insecure HTTP destinations", () => {
    expect(URL_PATTERN.test("https://example.com")).toBe(true);
    expect(URL_PATTERN.test("http://example.com")).toBe(false);
  });
});