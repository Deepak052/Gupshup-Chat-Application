export const formatChatForList = (chat, currentUserId, allUsers = []) => {
  if (!chat || !chat._id) return null;

  let name = "Unknown Chat";
  let avatar = "https://randomuser.me/api/portraits/lego/1.jpg";
  let targetUserId = null;
  let targetUser = null;

  if (chat.isGroupChat) {
    name = chat.chatName || "Unnamed Group";
    avatar = "https://randomuser.me/api/portraits/lego/3.jpg";
  } else {
    const members = Array.isArray(chat.members) ? chat.members : [];
    const otherMember = members.find((m) => {
      const id = m?._id || m;
      return id?.toString() !== currentUserId?.toString();
    });
    const otherId = otherMember?._id || otherMember;
    targetUserId = otherId || null;

    const fallbackUser = allUsers.find((u) => u.id === otherId);
    targetUser = typeof otherMember === "object" ? otherMember : null;

    const fullName = targetUser
      ? `${targetUser.firstName || ""} ${targetUser.lastName || ""}`.trim()
      : "";
    name =
      fullName ||
      fallbackUser?.name ||
      targetUser?.email ||
      fallbackUser?.email ||
      "Unknown User";
    avatar =
      targetUser?.avatar ||
      fallbackUser?.avatar ||
      "https://randomuser.me/api/portraits/lego/2.jpg";
  }

  let lastMessage = "";
  let lastMessageTime = chat.updatedAt || chat.createdAt;
  if (chat.lastMessage) {
    if (chat.lastMessage.content) {
      lastMessage = chat.lastMessage.content;
    } else if (chat.lastMessage.attachments?.length > 0) {
      const type = chat.lastMessage.attachments[0].type;
      lastMessage =
        type === "image"
          ? "📷 Photo"
          : type === "video"
          ? "🎥 Video"
          : type === "audio"
          ? "🎵 Audio"
          : "📎 Document";
    }
    if (chat.lastMessage.createdAt) {
      lastMessageTime = chat.lastMessage.createdAt;
    }
  }

  return {
    id: chat._id,
    targetUserId,
    name,
    avatar,
    lastMessage,
    updatedAt: lastMessageTime,
    time: lastMessageTime
      ? new Date(lastMessageTime).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "",
    unread: chat.unread || 0,
    isFavourite: Boolean(chat.isFavourite),
    isMuted: Boolean(chat.isMuted),
    isArchived: Boolean(chat.isArchived),
    isGroup: Boolean(chat.isGroupChat),
    members: Array.isArray(chat.members) ? chat.members : [],
    groupAdmin: chat.groupAdmin || null,
    about: targetUser?.statusMessage || "",
    email: targetUser?.email || "",
    phone: targetUser?.phone || "",
  };
};
