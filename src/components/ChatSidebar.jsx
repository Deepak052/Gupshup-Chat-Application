import { useState, useEffect } from "react";
import { Plus, MoreVertical, Archive, ArrowLeft, BellOff, Star, X, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import OptionsModal from "../Pages/Modals/OptionsModal";
import NewChatOverlay from "../Pages/Modals/NewChatOverlay";
import api from "../utils/api.js";
import { formatChatForList } from "../utils/chatUtils";

const ChatSidebar = ({
  chatList,
  setChatList,
  allUsers,
  onlineUsers = [],
  selectedChatId,
  isLoading,
  error,
  activeTab,
  setActiveTab,
  showArchived,
  setShowArchived,
  isNewChatOpen,
  setIsNewChatOpen,
  newChatGroupMode,
  setNewChatGroupMode,
  showStarredModal,
  setShowStarredModal,
  onSelectChat,
}) => {
  const [search, setSearch] = useState("");
  const [openOptionModal, setOpenOptionModal] = useState(false);
  const [starredMessages, setStarredMessages] = useState([]);
  const [loadingStarred, setLoadingStarred] = useState(false);
  const [actionError, setActionError] = useState(null);
  const navigate = useNavigate();
  const currentUserId = localStorage.getItem("userId");

  // Load starred messages when modal opens
  useEffect(() => {
    if (!showStarredModal) return;
    let active = true;
    (async () => {
      setLoadingStarred(true);
      try {
        const res = await api.get("/message/starred");
        if (active && res.data.success) {
          setStarredMessages(res.data.messages || []);
        }
      } catch (err) {
        console.error("Failed to fetch starred messages:", err);
      } finally {
        if (active) setLoadingStarred(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showStarredModal]);

  const handleStartNewChat = async (userId, groupChat = null) => {
    setActionError(null);
    try {
      let newChat;
      if (groupChat) {
        newChat = formatChatForList(groupChat, currentUserId, allUsers);
      } else {
        if (!userId) return;
        const res = await api.post("/chat", { userId });
        if (!res.data.success) {
          throw new Error("Failed to create chat.");
        }
        newChat = formatChatForList(res.data.chat, currentUserId, allUsers);
      }

      if (!newChat) return;

      setChatList((prev) => {
        if (prev.some((c) => c.id === newChat.id)) {
          return prev;
        }
        return [newChat, ...prev];
      });
      setIsNewChatOpen(false);
      setNewChatGroupMode(false);
      onSelectChat(newChat);
    } catch (err) {
      console.error("Error starting new chat:", err);
      setActionError(err.response?.data?.message || "Failed to start chat.");
    }
  };

  const archivedCount = chatList.filter((c) => c.isArchived).length;

  const filteredChats = chatList.filter((chat) => {
    if (!chat || !chat.id || !chat.name) return false;
    if (showArchived ? !chat.isArchived : chat.isArchived) return false;
    const matchesSearch = chat.name
      .toLowerCase()
      .includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (showArchived) return true;
    return (
      activeTab === "All" ||
      (activeTab === "Unread" && chat.unread > 0) ||
      (activeTab === "Favourites" && chat.isFavourite) ||
      (activeTab === "Groups" && chat.isGroup)
    );
  });

  return (
    <div className="h-[100dvh] w-full md:w-80 bg-[#1e1e1e] text-white flex flex-col border-r border-gray-700 relative overflow-hidden">
      {/* Header */}
      <div className="px-3 sm:px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center space-x-2 min-w-0">
          {showArchived && (
            <button
              type="button"
              aria-label="Back to chats"
              onClick={() => setShowArchived(false)}
              className="text-gray-300 hover:text-white p-1 -ml-1 rounded-full hover:bg-[#2a2a2a]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h1 className="text-lg sm:text-xl font-bold truncate">
            {showArchived ? "Archived" : "Gupshup"}
          </h1>
        </div>
        <div className="flex items-center space-x-1 sm:space-x-2 relative flex-shrink-0">
          <button
            type="button"
            title="New chat"
            onClick={() => {
              setNewChatGroupMode(false);
              setIsNewChatOpen(true);
            }}
            className="hover:bg-[#2a2a2a] p-2 rounded-full transition"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Settings"
            onClick={() => navigate("/settings")}
            className="md:hidden hover:bg-[#2a2a2a] p-2 rounded-full transition"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="More options"
            onClick={() => setOpenOptionModal((prev) => !prev)}
            className="hover:bg-[#2a2a2a] p-2 rounded-full transition"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          <OptionsModal
            isOpen={openOptionModal}
            onClose={() => setOpenOptionModal(false)}
            onNewGroup={() => {
              setOpenOptionModal(false);
              setNewChatGroupMode(true);
              setIsNewChatOpen(true);
            }}
            onStarredMessages={() => {
              setOpenOptionModal(false);
              setShowStarredModal(true);
            }}
            onOpenSettings={() => {
              setOpenOptionModal(false);
              navigate("/settings");
            }}
            onOpenProfile={() => {
              setOpenOptionModal(false);
              navigate("/profile");
            }}
          />
        </div>
      </div>

      {/* Search */}
      <div className="px-4 mb-2 flex-shrink-0">
        <input
          type="text"
          placeholder="Search chats"
          className="w-full rounded-full bg-[#2a2a2a] py-2 px-4 text-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-green-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Filter Tabs */}
      {!showArchived && (
        <div className="px-3 flex space-x-1.5 mb-3 text-xs flex-nowrap overflow-x-auto scrollbar-hide flex-shrink-0">
          {["All", "Unread", "Favourites", "Groups"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-full transition flex-shrink-0 whitespace-nowrap ${
                activeTab === tab
                  ? "bg-green-600 text-white preserve-color"
                  : "bg-[#2a2a2a] text-gray-300 hover:bg-[#333333]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      )}

      {/* Archived row */}
      {!showArchived && archivedCount > 0 && (
        <button
          type="button"
          onClick={() => setShowArchived(true)}
          className="flex items-center justify-between px-4 py-2.5 text-gray-300 hover:bg-[#2a2a2a] text-sm border-b border-gray-800 flex-shrink-0"
        >
          <span className="flex items-center space-x-3">
            <Archive className="w-4 h-4 text-green-500" />
            <span>Archived</span>
          </span>
          <span className="text-xs text-green-400 font-semibold">
            {archivedCount}
          </span>
        </button>
      )}

      {actionError && (
        <div className="mx-4 my-2 px-3 py-2 text-xs text-red-400 bg-red-500/10 rounded-md">
          {actionError}
        </div>
      )}

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 text-gray-400 text-sm">Loading chats...</div>
        ) : error ? (
          <div className="p-4 text-red-400 text-sm">{error}</div>
        ) : filteredChats.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm space-y-2">
            <p>{showArchived ? "No archived chats." : "No chats found."}</p>
            {!showArchived && (
              <button
                type="button"
                onClick={() => {
                  setNewChatGroupMode(false);
                  setIsNewChatOpen(true);
                }}
                className="text-green-400 hover:underline text-xs"
              >
                Start a new chat
              </button>
            )}
          </div>
        ) : (
          filteredChats.map((chat) => {
            const isOnline =
              !chat.isGroup &&
              chat.targetUserId &&
              onlineUsers.includes(chat.targetUserId);
            const isSelected = chat.id === selectedChatId;

            return (
              <div
                key={chat.id}
                className={`flex items-center px-4 py-3 cursor-pointer relative transition ${
                  isSelected ? "bg-[#2a3942]" : "hover:bg-[#2a2a2a]"
                }`}
                onClick={() => onSelectChat(chat)}
              >
                <div className="relative flex-shrink-0">
                  <img
                    src={chat.avatar}
                    alt={chat.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-[#1e1e1e] preserve-color" />
                  )}
                </div>
                <div className="ml-3 flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <h2 className="font-semibold text-sm truncate flex items-center gap-1">
                      <span className="truncate">{chat.name}</span>
                      {chat.isFavourite && (
                        <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 flex-shrink-0" />
                      )}
                      {chat.isMuted && (
                        <BellOff className="w-3 h-3 text-gray-400 flex-shrink-0" />
                      )}
                    </h2>
                    <span className="text-[11px] text-gray-400 flex-shrink-0 ml-2">
                      {chat.time}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mt-0.5">
                    <p className="text-xs text-gray-400 truncate">
                      {chat.lastMessage || "No messages yet"}
                    </p>
                    {chat.unread > 0 && (
                      <div className="ml-2 bg-green-500 text-[11px] text-white min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center font-bold flex-shrink-0 preserve-color">
                        {chat.unread}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Chat / New Group Overlay */}
      <NewChatOverlay
        isOpen={isNewChatOpen}
        initialGroupMode={newChatGroupMode}
        onClose={() => {
          setIsNewChatOpen(false);
          setNewChatGroupMode(false);
        }}
        users={allUsers}
        onStartChat={handleStartNewChat}
      />

      {/* Starred Messages Modal */}
      {showStarredModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex">
          <div className="w-full sm:w-96 md:w-[400px] max-w-full h-[100dvh] bg-[#111b21] text-white flex flex-col overflow-hidden shadow-2xl border-r border-gray-700/60">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 flex-shrink-0">
              <div className="flex items-center space-x-2.5 min-w-0">
                <button
                  type="button"
                  aria-label="Back"
                  onClick={() => setShowStarredModal(false)}
                  className="sm:hidden p-1.5 -ml-1.5 rounded-full hover:bg-[#2a3942]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Star className="w-5 h-5 text-yellow-400 fill-yellow-400 flex-shrink-0" />
                <h2 className="text-base sm:text-lg font-semibold truncate">
                  Starred Messages
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close starred messages"
                onClick={() => setShowStarredModal(false)}
                className="hidden sm:flex text-gray-400 hover:text-white p-1.5 rounded-full hover:bg-[#2a3942]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2.5">
              {loadingStarred ? (
                <p className="text-sm text-gray-400 text-center py-8">
                  Loading starred messages...
                </p>
              ) : starredMessages.length === 0 ? (
                <p className="text-sm text-gray-400 text-center mt-10 px-4">
                  No starred messages yet. Select a message in a chat and tap the star icon.
                </p>
              ) : (
                starredMessages.map((msg) => {
                  const senderName =
                    `${msg.sender?.firstName || ""} ${msg.sender?.lastName || ""}`.trim() ||
                    "Unknown";
                  return (
                    <button
                      type="button"
                      key={msg._id}
                      className="w-full text-left bg-[#202c33] rounded-lg p-3 space-y-1.5 cursor-pointer hover:bg-[#2a3942] active:bg-[#2a3942] transition"
                      onClick={() => {
                        const targetChat = chatList.find((c) => c.id === msg.chat?._id);
                        if (targetChat) {
                          onSelectChat(targetChat);
                          setShowStarredModal(false);
                        }
                      }}
                    >
                      <div className="flex justify-between items-center gap-2 text-xs text-green-400">
                        <span className="truncate font-medium">{senderName}</span>
                        <span className="text-gray-400 flex-shrink-0">
                          {new Date(msg.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-100 break-words">
                        {msg.content ||
                          (msg.attachments?.length
                            ? `📎 ${msg.attachments[0].name || "Attachment"}`
                            : "")}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <div className="hidden sm:block flex-1" onClick={() => setShowStarredModal(false)} />
        </div>
      )}
    </div>
  );
};

export default ChatSidebar;
