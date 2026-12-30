import { useState, useEffect, useRef, useContext } from "react";
import {
  ArrowLeft,
  Star,
  Trash2,
  Ban,
  Flag,
  BellOff,
  Archive,
  Heart,
} from "lucide-react";
import api from "../utils/api.js";
import { AuthContext } from "../context/AuthContext";

const ClientProfile = ({
  onClose,
  chat,
  isOnline = false,
  onChatUpdated,
  onChatDeleted,
}) => {
  const { currentUser, refreshCurrentUser } = useContext(AuthContext);
  const [contactDetails, setContactDetails] = useState(null);
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const containerRef = useRef(null);

  const isBlocked = Boolean(
    chat?.targetUserId &&
      currentUser?.blockedUsers?.some(
        (u) => (u?._id || u)?.toString() === chat.targetUserId.toString()
      )
  );

  useEffect(() => {
    let active = true;
    setFeedback("");
    setContactDetails(null);
    setMedia([]);

    const loadDetails = async () => {
      if (!chat?.id) return;
      setLoading(true);
      try {
        const requests = [api.get(`/chat/${chat.id}/media`)];
        if (!chat.isGroup && chat.targetUserId) {
          requests.push(api.get(`/users/get-user/${chat.targetUserId}`));
        }
        const results = await Promise.allSettled(requests);
        if (!active) return;
        if (results[0].status === "fulfilled" && results[0].value.data.success) {
          setMedia(results[0].value.data.media || []);
        }
        if (
          results[1] &&
          results[1].status === "fulfilled" &&
          results[1].value.data.success
        ) {
          setContactDetails(results[1].value.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch contact info:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDetails();
    return () => {
      active = false;
    };
  }, [chat?.id, chat?.isGroup, chat?.targetUserId]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2500);
  };

  const handleToggleChatFlag = async (endpoint, field, labelOn, labelOff) => {
    if (!chat?.id) return;
    try {
      const res = await api.put(`/chat/${chat.id}/${endpoint}`, {});
      if (res.data.success) {
        const val = res.data[field];
        onChatUpdated?.(chat.id, { [field]: val });
        showMsg(val ? labelOn : labelOff);
      }
    } catch (err) {
      showMsg(err.response?.data?.message || "Action failed.");
    }
  };

  const handleBlockToggle = async () => {
    if (!chat?.targetUserId) return;
    try {
      if (isBlocked) {
        await api.post("/users/unblock", { targetUserId: chat.targetUserId });
        showMsg(`Unblocked ${displayName}`);
      } else {
        await api.post("/users/block", { targetUserId: chat.targetUserId });
        showMsg(`Blocked ${displayName}`);
      }
      refreshCurrentUser?.();
    } catch (err) {
      showMsg(err.response?.data?.message || "Failed to update block status.");
    }
  };

  const handleReport = async () => {
    if (!chat?.targetUserId) return;
    try {
      await api.post("/users/report", { targetUserId: chat.targetUserId });
      showMsg(`Reported ${displayName}`);
    } catch (err) {
      showMsg(err.response?.data?.message || "Failed to report user.");
    }
  };

  const handleDeleteChat = async () => {
    if (!chat?.id) return;
    try {
      await api.put(`/chat/${chat.id}/delete`, {});
      onChatDeleted?.(chat.id);
    } catch (err) {
      showMsg(err.response?.data?.message || "Failed to delete chat.");
    }
  };

  const displayName = chat?.name || "Unknown User";
  const avatar =
    contactDetails?.avatar ||
    chat?.avatar ||
    "https://randomuser.me/api/portraits/lego/2.jpg";
  const about =
    contactDetails?.statusMessage ||
    chat?.about ||
    "Hey there! I am using Gupshup.";
  const email = contactDetails?.email || chat?.email || "";
  const phone = contactDetails?.phone || chat?.phone || "";
  const imageMedia = media.filter((m) => m.type === "image");
  const docMedia = media.filter((m) => m.type !== "image");

  return (
    <div
      ref={containerRef}
      className="w-full sm:w-[380px] max-w-full h-[100dvh] bg-[#111b21] text-white flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center space-x-3 p-4 border-b border-gray-700/60 flex-shrink-0">
        <button type="button" onClick={onClose} className="hover:text-green-400">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold">
          {chat?.isGroup ? "Group Info" : "Contact Info"}
        </h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">

      {feedback && (
        <div className="mb-3 px-3 py-2 text-xs rounded-md bg-green-600/20 border border-green-500/40 text-green-300">
          {feedback}
        </div>
      )}

      {/* Avatar & Name */}
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <img
            src={avatar}
            alt={displayName}
            className="w-24 h-24 rounded-full object-cover border-2 border-gray-700"
          />
          {!chat?.isGroup && isOnline && (
            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-[#111b21] preserve-color" />
          )}
        </div>
        <h3 className="text-xl font-semibold mt-3">{displayName}</h3>
        {!chat?.isGroup && (
          <p className="text-xs text-green-400 mt-0.5">
            {isOnline ? "Online" : "Offline"}
          </p>
        )}
        {email && <p className="text-gray-400 text-xs mt-1">{email}</p>}
        {phone && <p className="text-gray-400 text-xs mt-0.5">{phone}</p>}
      </div>

      {/* About / Description */}
      {!chat?.isGroup && (
        <div className="mt-6 bg-[#202c33] rounded-lg p-3">
          <h4 className="text-gray-400 text-[11px] uppercase mb-1">About</h4>
          <p className="text-sm text-white">
            {loading ? "Loading..." : about}
          </p>
        </div>
      )}

      {/* Group Members */}
      {chat?.isGroup && Array.isArray(chat.members) && (
        <div className="mt-6 bg-[#202c33] rounded-lg p-3">
          <h4 className="text-gray-400 text-[11px] uppercase mb-2">
            {chat.members.length} Members
          </h4>
          <div className="space-y-2.5 max-h-52 overflow-y-auto">
            {chat.members.map((member) => {
              const mId = member._id || member;
              const mName =
                `${member.firstName || ""} ${member.lastName || ""}`.trim() ||
                member.email ||
                "Member";
              const isAdmin =
                (chat.groupAdmin?._id || chat.groupAdmin)?.toString() ===
                mId?.toString();
              return (
                <div key={mId} className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={
                        member.avatar ||
                        "https://randomuser.me/api/portraits/lego/2.jpg"
                      }
                      alt={mName}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="text-sm truncate">{mName}</span>
                  </div>
                  {isAdmin && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-green-600/20 text-green-400">
                      Admin
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shared Media */}
      <div className="mt-6">
        <h4 className="text-gray-400 text-[11px] uppercase mb-2">
          Media & Documents ({media.length})
        </h4>
        {media.length === 0 ? (
          <p className="text-xs text-gray-500">No shared media yet.</p>
        ) : (
          <div className="space-y-2">
            {imageMedia.length > 0 && (
              <div className="flex space-x-2 overflow-x-auto pb-1">
                {imageMedia.map((item, index) => (
                  <a
                    key={index}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-shrink-0"
                  >
                    <img
                      src={item.url}
                      alt={item.name || `media-${index}`}
                      className="w-20 h-20 rounded-md object-cover border border-gray-700"
                    />
                  </a>
                ))}
              </div>
            )}
            {docMedia.length > 0 && (
              <div className="space-y-1">
                {docMedia.slice(0, 5).map((item, index) => (
                  <a
                    key={index}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-xs text-blue-300 hover:underline bg-[#202c33] px-2.5 py-1.5 rounded truncate"
                  >
                    📎 {item.name || item.type}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chat Preferences */}
      <div className="mt-6 space-y-2">
        <button
          type="button"
          onClick={() =>
            handleToggleChatFlag(
              "mute",
              "isMuted",
              "Notifications muted",
              "Notifications unmuted"
            )
          }
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-[#202c33] text-sm"
        >
          <span className="flex items-center gap-3">
            <BellOff className="w-4 h-4 text-gray-400" /> Mute notifications
          </span>
          <span className="text-xs text-gray-400">
            {chat?.isMuted ? "On" : "Off"}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            handleToggleChatFlag(
              "favourite",
              "isFavourite",
              "Added to favourites",
              "Removed from favourites"
            )
          }
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-[#202c33] text-sm"
        >
          <span className="flex items-center gap-3">
            <Heart className="w-4 h-4 text-gray-400" /> Favourite
          </span>
          <Star
            className={`w-4 h-4 ${
              chat?.isFavourite
                ? "text-yellow-400 fill-yellow-400"
                : "text-gray-500"
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() =>
            handleToggleChatFlag(
              "archive",
              "isArchived",
              "Chat archived",
              "Chat unarchived"
            )
          }
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-[#202c33] text-sm"
        >
          <span className="flex items-center gap-3">
            <Archive className="w-4 h-4 text-gray-400" /> Archive chat
          </span>
          <span className="text-xs text-gray-400">
            {chat?.isArchived ? "Archived" : "Active"}
          </span>
        </button>
      </div>

      {/* Danger Actions */}
      <div className="mt-6 pt-4 border-t border-gray-700/60 space-y-2 text-red-400 text-sm">
        {!chat?.isGroup && chat?.targetUserId && (
          <>
            <button
              type="button"
              onClick={handleBlockToggle}
              className="w-full flex items-center space-x-3 p-2.5 rounded-lg hover:bg-red-500/10"
            >
              <Ban className="w-4 h-4" />
              <span>
                {isBlocked ? `Unblock ${displayName}` : `Block ${displayName}`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleReport}
              className="w-full flex items-center space-x-3 p-2.5 rounded-lg hover:bg-red-500/10"
            >
              <Flag className="w-4 h-4" />
              <span>Report {displayName}</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={handleDeleteChat}
          className="w-full flex items-center space-x-3 p-2.5 rounded-lg hover:bg-red-500/10"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete chat</span>
        </button>
      </div>
      </div>
    </div>
  );
};

export default ClientProfile;
