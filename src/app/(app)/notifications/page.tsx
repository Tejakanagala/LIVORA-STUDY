import { updatesFor } from "@/server/updates";
import { requireRole } from "@/lib/auth";
import { NoticeList } from "./NoticeList";
import { AvatarArt, PetArt } from "@/components/Characters";

export default async function NotificationsPage() {
  const u = await requireRole("student");
  return (
    <>
      <div className="page-art" aria-hidden="true">
        <AvatarArt id={u.character.avatarId ?? "avatar-01"} expr="news" height={96} sizes="90px" />
        <PetArt id={u.character.petId ?? "gecko"} expr="news" height={58} sizes="64px" />
      </div>
      <NoticeList notices={(await updatesFor(u)).notices} />
    </>
  );
}
