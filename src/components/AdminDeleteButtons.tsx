import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { deleteCard, deleteOrder, setDelivered } from "@/lib/admin.functions";

const useRefresh = () => {
  const qc = useQueryClient();
  return () => { qc.invalidateQueries({ queryKey: ["admin-orders"] }); qc.invalidateQueries({ queryKey: ["admin-cards"] }); qc.invalidateQueries({ queryKey: ["admin-available-cards"] }); };
};

function Confirm({ label, title, body, onConfirm, pending }: { label: string; title: string; body: string; onConfirm: () => void; pending: boolean }) {
  return <AlertDialog>
    <AlertDialogTrigger asChild><Button size="sm" variant="outline" className="text-destructive" aria-label={label} disabled={pending}><Trash2 className="mr-1 size-4" />Delete</Button></AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{body}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function DeleteOrderButton({ orderId, name }: { orderId: string; name: string }) {
  const refresh = useRefresh();
  const fn = useServerFn(deleteOrder);
  const m = useMutation({ mutationFn: () => fn({ data: { orderId } }), onSuccess: () => { toast.success("Order deleted"); refresh(); }, onError: () => toast.error("Couldn't delete the order") });
  return <Confirm label={`Delete order for ${name}`} title={`Delete order for ${name}?`} body="This can't be undone. Cards not yet activated go back to available stock; activated cards stay with their owner." onConfirm={() => m.mutate()} pending={m.isPending} />;
}

export function DeleteCardButton({ cardId, activated }: { cardId: string; activated: boolean }) {
  const refresh = useRefresh();
  const fn = useServerFn(deleteCard);
  const m = useMutation({ mutationFn: () => fn({ data: { cardId } }), onSuccess: () => { toast.success(`Card ${cardId} deleted`); refresh(); }, onError: () => toast.error("Couldn't delete the card") });
  return <Confirm label={`Delete card ${cardId}`} title={`Delete card ${cardId}?`} body={`This can't be undone. ${activated ? "This card is activated — its link will stop working. " : ""}It is also removed from any order.`} onConfirm={() => m.mutate()} pending={m.isPending} />;
}

export function DeliveredButton({ orderId, deliveredAt }: { orderId: string; deliveredAt: string | null }) {
  const refresh = useRefresh();
  const fn = useServerFn(setDelivered);
  const m = useMutation({ mutationFn: () => fn({ data: { orderId, delivered: !deliveredAt } }), onSuccess: () => { toast.success(deliveredAt ? "Marked not delivered" : "Marked delivered"); refresh(); }, onError: () => toast.error("Couldn't update delivery status") });
  return <Button size="sm" variant={deliveredAt ? "secondary" : "outline"} disabled={m.isPending} onClick={() => m.mutate()}><CheckCircle2 className="mr-1 size-4" />{deliveredAt ? "Undo Delivered" : "Mark Delivered"}</Button>;
}
