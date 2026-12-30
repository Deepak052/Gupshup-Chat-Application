import { useContext } from "react";
import {
  Info,
  BellOff,
  Heart,
  Archive,
  XCircle,
  Flag,
  Ban,
  Trash,
  Trash2,
} from "lucide-react";
import api from "../../utils/api.js";
import { AuthContext } from "../../context/AuthContext";

const ChatOptionsModal = ({
  isOpen,
  onClose,
  chatId,
  selectedChat,
  onOpenContactInfo,
  onCloseChat,
  onClearMessages,
  onChatUpdated,
  onChatDeleted,
}) => {
  const { currentUser, refreshCurrentUser } = useContext(AuthContext);
  const chat = selectedChat || {};

  if (!isOpen || !chatId) return null;

  const isBlocked = Boolean(
    chat.targetUserId &&
      currentUser?.blockedUsers?.some(
        (u) => (u?._id || u)?.toString() === chat.targetUserId.toString()
      )
  );

  const handleToggle = async (endpoint, field) => {
    try {
      const res = await api.put(`/chat/${chatId}/${endpoint}`, {});
      if (res.data.success) {
        onChatUpdated?.(chatId, { [field]: res.data[field] });
      }
    } catch (err) {
      console.error(`Failed to toggle ${field}:`, err);
    } finally {
      onClose();
    }
  };

  const handleReport = async () => {
    if (!chat.targetUserId) return;
    try {
      await api.post("/users/report", { targetUserId: chat.targetUserId });
    } catch (err) {
      console.error("Failed to report user:", err);
    } finally {
      onClose();
    }
  };

  const handleBlockToggle = async () => {
    if (!chat.targetUserId) return;
    try {
      if (isBlocked) {
        await api.post("/users/unblock", { targetUserId: chat.targetUserId });
      } else {
        await api.post("/users/block", { targetUserId: chat.targetUserId });
      }
      refreshCurrentUser?.();
    } catch (err) {
      console.error("Failed to block/unblock user:", err);
    } finally {
      onClose();
    }
  };

  const handleClearChat = async () => {
    try {
      await api.put(`/chat/${chatId}/clear`, {});
      onClearMessages?.();
    } catch (err) {
      console.error("Failed to clear chat:", err);
    } finally {
      onClose();
    }
  };

  const handleDeleteChat = async () => {
    try {
      await api.put(`/chat/${chatId}/delete`, {});
      onChatDeleted?.(chatId);
    } catch (err) {
      console.error("Failed to delete chat:", err);
    } finally {
      onClose();
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50">
      <div
        className="absolute right-3 top-14 bg-[#202c33] text-white w-60 max-w-[calc(100vw-1.5rem)] max-h-[75dvh] overflow-y-auto rounded-md shadow-xl py-2 border border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        <ul className="text-sm space-y-1 px-2">
          <Option
            icon={<Info className="w-4 h-4" />}
            text={chat.isGroup ? "Group info" : "Contact info"}
            onClick={() => {
              onClose();
              onOpenContactInfo?.();
            }}
          />
          <Option
            icon={<BellOff className="w-4 h-4" />}
            text={chat.isMuted ? "Unmute notifications" : "Mute notifications"}
            onClick={() => handleToggle("mute", "isMuted")}
          />
          <Option
            icon={<Heart className="w-4 h-4" />}
            text={
              chat.isFavourite ? "Remove from favourites" : "Add to favourites"
            }
            onClick={() => handleToggle("favourite", "isFavourite")}
          />
          <Option
            icon={<Archive className="w-4 h-4" />}
            text={chat.isArchived ? "Unarchive chat" : "Archive chat"}
            onClick={() => handleToggle("archive", "isArchived")}
          />
          <Option
            icon={<XCircle className="w-4 h-4" />}
            text="Close chat"
            onClick={() => {
              onClose();
              onCloseChat?.();
            }}
          />
          <hr className="border-gray-600 my-1" />
          {!chat.isGroup && chat.targetUserId && (
            <>
              <Option
                icon={<Flag className="w-4 h-4" />}
                text="Report"
                danger
                onClick={handleReport}
              />
              <Option
                icon={<Ban className="w-4 h-4" />}
                text={isBlocked ? "Unblock" : "Block"}
                danger
                onClick={handleBlockToggle}
              />
            </>
          )}
          <Option
            icon={<Trash className="w-4 h-4" />}
            text="Clear chat"
            danger
            onClick={handleClearChat}
          />
          <Option
            icon={<Trash2 className="w-4 h-4" />}
            text="Delete chat"
            danger
            onClick={handleDeleteChat}
          />
        </ul>
      </div>
    </div>
  );
};

const Option = ({ icon, text, danger, onClick }) => (
  <li
    className={`flex items-center space-x-3 px-3 py-2 rounded-md cursor-pointer hover:bg-[#2a3942] ${
      danger ? "text-red-400" : ""
    }`}
    onClick={onClick}
  >
    {icon}
    <span>{text}</span>
  </li>
);

export default ChatOptionsModal;
