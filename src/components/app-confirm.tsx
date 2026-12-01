import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "./ui/alert-dialog";
export type Confirmation = { title: string; message: string; action: () => void };
export function AppConfirm({
  pending,
  onClose,
}: {
  pending: Confirmation | null;
  onClose: () => void;
}) {
  return (
    <AlertDialog
      open={!!pending}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl border-[#F5DFE5] bg-[#FFF7F1] text-[#563944]">
        <AlertDialogTitle className="text-[#895A68]">{pending?.title}</AlertDialogTitle>
        <AlertDialogDescription className="text-[#75535e]">
          {pending?.message}
        </AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel className="mt-0 rounded-xl border-[#C68C9D] bg-white text-[#895A68]">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            className="rounded-xl bg-[#895A68] text-white hover:bg-[#75535e]"
            onClick={() => pending?.action()}
          >
            Confirmar
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function AppNotice({ message, error = false }: { message: string; error?: boolean }) {
  return message ? (
    <p
      role={error ? "alert" : "status"}
      className={
        "rounded-xl border border-[#C68C9D] bg-[#F5DFE5] p-3 text-sm " +
        (error ? "text-[#802d46]" : "text-[#563944]")
      }
    >
      {message}
    </p>
  ) : null;
}
