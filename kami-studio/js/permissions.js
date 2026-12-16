export function isGlobalStaff(user) {
  return (user?.roles || []).some((role) => ["admin", "moderator"].includes(role));
}

export function isGroupLeaderOrOwner(group, user) {
  if (!group || !user) return false;
  return (
    group.owner_id === user.id ||
    Boolean(
      group.members?.some(
        (member) => member.user_id === user.id && member.scan_role?.name === "leader",
      ),
    )
  );
}

export function canEditWork(work, user, group) {
  if (!work || !user) return false;
  if (isGlobalStaff(user)) return true;
  if (work.created_by != null && work.created_by === user.id) return true;
  return (user.roles || []).includes("uploader") && isGroupLeaderOrOwner(group, user);
}
