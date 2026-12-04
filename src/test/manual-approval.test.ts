import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ insert: vi.fn(), orderEmail: vi.fn(), single: vi.fn(), rpc: vi.fn(), getUserById: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (input: unknown) => input;
  const builder = {
    middleware: () => builder,
    inputValidator: (fn: typeof validate) => { validate = fn; return builder; },
    handler: (fn: (args: unknown) => unknown) => (args: { data?: unknown } = {}) => fn({ data: validate(args.data), context: { userId: "admin-user" } }),
  }; return builder;
} }));
vi.mock("@/lib/products.server", () => ({ loadCatalog: async () => [{ name: "Google Review Card", price: 499, isActive: true }] }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ insert: mocks.insert, select: () => ({ eq: () => ({ maybeSingle: mocks.orderEmail }) }) }), rpc: mocks.rpc, auth: { admin: { getUserById: mocks.getUserById } },
} }));
import { createOrder } from "@/lib/orders.functions";
import { reviewPayment } from "@/lib/admin.functions";
const orderId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const input = { product: "Google Review Card" as const, quantity: 2, customerName: "Approval Test", customerEmail: "buyer@example.com", phone: "9876543210", shippingAddress: "123 Test Street", city: "Delhi", state: "Delhi", pincode: "110001", utrNumber: "412345678901" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
  mocks.single.mockResolvedValue({ data: { id: orderId }, error: null });
  mocks.getUserById.mockResolvedValue({ data: { user: { email: "devalgupta7840@gmail.com" } } });
  mocks.orderEmail.mockResolvedValue({ data: { customer_email: "buyer@example.com", amount: 998, utr_number: "412345678901" } });
  mocks.rpc.mockResolvedValue({ data: ["TD84K2", "TD93N7"], error: null });
});
describe("manual approval server rules", () => {
  it("submits pending approval with UTR and no assigned IDs", async () => {
    await createOrder({ data: input });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ payment_status: "pending_approval", utr_number: "412345678901", assigned_card_ids: null, quantity: 2, amount: 998 }));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("approval delegates assignment to the atomic order operation", async () => {
    const result = await reviewPayment({ data: { orderId, decision: "approve" } });
    expect(mocks.rpc).toHaveBeenCalledWith("review_order_payment", { p_order_id: orderId, p_decision: "approve" });
    expect(result.assignedCardIds).toEqual(["TD84K2", "TD93N7"]);
  });
  it("reject delegates rejection without changing inventory in the browser", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    const result = await reviewPayment({ data: { orderId, decision: "reject" } });
    expect(mocks.rpc).toHaveBeenCalledWith("review_order_payment", { p_order_id: orderId, p_decision: "reject" });
    expect(result.assignedCardIds).toEqual([]);
  });
  it("non-admin accounts cannot approve or assign cards", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email: "buyer@example.com" } } });
    await expect(reviewPayment({ data: { orderId, decision: "approve" } })).rejects.toThrow("Not authorized");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("admin cannot approve an order placed with the admin's own email", async () => {
    mocks.orderEmail.mockResolvedValue({ data: { customer_email: "devalgupta7840@gmail.com" } });
    await expect(reviewPayment({ data: { orderId, decision: "approve" } })).rejects.toThrow("own orders");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
describe("no free approvals", () => {
  it("refuses to approve a zero-amount order", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email: "devalgupta7840@gmail.com" } } });
    mocks.orderEmail.mockResolvedValue({ data: { customer_email: "alt@example.com", amount: 0, utr_number: "412345678901" } });
    await expect(reviewPayment({ data: { orderId: "22708226-6861-4024-86db-1a6bfa9ad337", decision: "approve" } })).rejects.toThrow("Only paid orders");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
