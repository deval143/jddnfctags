import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PackageSearch } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { GoogleButton } from "@/components/GoogleButton";
import { useSession } from "@/hooks/use-session";
import { signInGoogle } from "@/lib/auth";

/** Order status is shown only to the signed-in owner of the checkout email, in My Orders. */
export function TrackOrderDialog() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { user } = useSession();
  async function signIn() {
    setBusy(true);
    try { await signInGoogle(); } catch { toast.error("Google sign-in failed. Please try again."); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <Button variant="outline" size="lg" className="rounded-full" onClick={() => setOpen(true)}><PackageSearch className="mr-2 size-4" />Track Order / Check Approval</Button>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Track your order</DialogTitle><DialogDescription>Sign in with the Gmail you entered at checkout to see payment approval, Card IDs and shipping in My Orders.</DialogDescription></DialogHeader>
      {user ? <Button asChild className="w-full"><Link to="/dashboard" onClick={() => setOpen(false)}>Open My Orders</Link></Button> : <GoogleButton onClick={signIn} disabled={busy} />}
    </DialogContent>
  </Dialog>;
}
