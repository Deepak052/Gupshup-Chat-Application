import { useState, useEffect, useCallback, useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import ChatSidebar from "../components/ChatSidebar";
import ChatWindow from "../components/ChatWindow";
import ClientProfile from "../components/ClientProfile";
import UserProfile from "../components/UserProfile";
import SettingsPanel from "../components/SettingsPanel";
import socket from "../socket";
import api from "../utils/api";
import { AuthContext } from "../context/AuthContext";
import { formatChatForList } from "../utils/chatUtils";

const ChatApp = ({ showSettings = false, showUserProfile = false }) => {
  const { currentUser } = useContext(AuthContext);
  const [selectedChat, setSelectedChat] = useState(null);
  const [showClientProfile, setShowClientProfile] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [chatList, setChatList] = useState([]);
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [chatError, setChatError] = useState(null);
  const [activeTab, setActiveTab] = useState("All");
  const [showArchived, setShowArchived] = useState(false);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [newChatGroupMode, setNewChatGroupMode] = useState(false);
  const [showStarredModal, setShowStarredModal] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();
  const currentUserId = currentUser?._id || localStorage.getItem("userId");

  // Connect Socket.IO and handle reconnects
  useEffect(() => {
    if (!currentUserId) return;

    if (!socket.connected) {
      socket.connect();
    }

    const handleConnect = () => {
      socket.emit("setup", { _id: currentUserId });
    };

    const handleOnlineUsers = (users) => {
      setOnlineUsers(Array.isArray(users) ? users : []);
    };

    if (socket.connected) {
      handleConnect();
    }

    socket.on("connect", handleConnect);
    socket.on("online-users", handleOnlineUsers);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("online-users", handleOnlineUsers);
    };
  }, [currentUserId]);

  // Fetch all users
  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.get("/users/get-all-users");
      const users = Array.isArray(res.data.data)
        ? res.data.data
            .filter((user) => user._id !== currentUserId)
            .map((user) => ({
              id: user._id,
              name:
                `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                user.email ||
                "Unknown User",
              email: user.email || "",
              phone: user.phone || "",
              avatar:
                user.avatar || "https://randomuser.me/api/portraits/lego/2.jpg",
              status: user.statusMessage || "Hey there! I am using Gupshup.",
            }))
        : [];
      setAllUsers(users);
      return users;
    } catch (err) {
      console.error("Error fetching users:", err);
      return [];
    }
  }, [currentUserId]);

  // Fetch user chats
  const fetchChats = useCallback(
    async (usersOverride) => {
      if (!currentUserId) return;
      setIsLoadingChats(true);
      setChatError(null);
      try {
        const res = await api.get("/chat");
        if (Array.isArray(res.data.chats)) {
          const usersList = usersOverride || allUsers;
          const formatted = res.data.chats
            .map((c) => formatChatForList(c, currentUserId, usersList))
            .filter(Boolean);
          setChatList(formatted);
        } else {
          setChatList([]);
          setChatError("Invalid chat data format.");
        }
      } catch (err) {
        console.error("Error fetching chats:", err);
        setChatError("Failed to load chats. Please try again.");
      } finally {
        setIsLoadingChats(false);
      }
    },
    [currentUserId, allUsers]
  );

  useEffect(() => {
    if (!currentUserId) return;
    let mounted = true;
    (async () => {
      const users = await fetchUsers();
      if (mounted) {
        await fetchChats(users);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  // Real-time chat list updates (new messages & new groups)
  useEffect(() => {
    const handleReceiveMessage = ({ chatId, message }) => {
      setChatList((prev) => {
        const preview = message?.content
          ? message.content
          : message?.attachments?.length > 0
          ? "📎 Attachment"
          : "";
        const timeStr = message?.createdAt
          ? new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "";

        const exists = prev.some((c) => c.id === chatId);
        if (!exists) {
          // A brand new chat was started with us — refresh list
          fetchChats();
          return prev;
        }

        const updated = prev.map((c) => {
          if (c.id !== chatId) return c;
          const isCurrentlyOpen = selectedChat?.id === chatId;
          return {
            ...c,
            lastMessage: preview,
            updatedAt: message?.createdAt || new Date().toISOString(),
            time: timeStr,
            unread: isCurrentlyOpen ? 0 : (c.unread || 0) + 1,
          };
        });

        // Sort most recent first
        updated.sort(
          (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
        );
        return updated;
      });
    };

    const handleGroupCreated = ({ chat }) => {
      if (!chat?._id) return;
      const formatted = formatChatForList(chat, currentUserId, allUsers);
      if (!formatted) return;
      setChatList((prev) => {
        if (prev.some((c) => c.id === formatted.id)) return prev;
        return [formatted, ...prev];
      });
    };

    socket.on("receive-message", handleReceiveMessage);
    socket.on("group-created", handleGroupCreated);

    return () => {
      socket.off("receive-message", handleReceiveMessage);
      socket.off("group-created", handleGroupCreated);
    };
  }, [selectedChat?.id, currentUserId, allUsers, fetchChats]);

  const handleSelectChat = useCallback(async (chat) => {
    setSelectedChat(chat);
    setShowClientProfile(false);
    setIsMobileSidebarOpen(false);
    if (chat?.id && chat.unread > 0) {
      setChatList((prev) =>
        prev.map((c) => (c.id === chat.id ? { ...c, unread: 0 } : c))
      );
      try {
        await api.put(`/chat/${chat.id}/read`, {});
      } catch (err) {
        console.error("Failed to mark chat read:", err);
      }
    }
  }, []);

  const handleMessageSent = useCallback((chatId, message) => {
    const preview = message?.content
      ? message.content
      : message?.attachments?.length > 0
      ? "📎 Attachment"
      : "";
    const timeStr = message?.createdAt
      ? new Date(message.createdAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    setChatList((prev) => {
      const updated = prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              lastMessage: preview,
              updatedAt: message?.createdAt || new Date().toISOString(),
              time: timeStr,
            }
          : c
      );
      updated.sort(
        (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
      );
      return updated;
    });
  }, []);

  const handleChatUpdated = useCallback((chatId, changes) => {
    setChatList((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, ...changes } : c))
    );
    setSelectedChat((prev) =>
      prev && prev.id === chatId ? { ...prev, ...changes } : prev
    );
  }, []);

  const handleChatDeleted = useCallback((chatId) => {
    setChatList((prev) => prev.filter((c) => c.id !== chatId));
    setSelectedChat((prev) => (prev && prev.id === chatId ? null : prev));
    setShowClientProfile(false);
    setIsMobileSidebarOpen(true);
  }, []);

  const totalUnread = chatList.reduce(
    (sum, c) => (c.isArchived ? sum : sum + (c.unread || 0)),
    0
  );

  return (
    <div className="gupshup-app flex h-[100dvh] w-screen overflow-hidden bg-gray-900 text-white relative">
      {/* Left Icon Rail - Hidden on mobile */}
      <div className="hidden md:flex w-16 flex-shrink-0 bg-[#1e1e1e] border-r border-gray-700 z-30">
        <Sidebar
          totalUnread={totalUnread}
          isOnline={onlineUsers.includes(currentUserId)}
          onChatsClick={() => {
            setShowArchived(false);
            setActiveTab("All");
            navigate("/");
          }}
          onGroupsClick={() => {
            setShowArchived(false);
            setActiveTab("Groups");
            navigate("/");
          }}
          onStarredClick={() => {
            setShowStarredModal(true);
          }}
          onNewChatClick={() => {
            setNewChatGroupMode(false);
            setIsNewChatOpen(true);
          }}
          onProfileClick={() => {
            setShowClientProfile(false);
            navigate("/profile");
          }}
          onSettingsClick={() => {
            setShowClientProfile(false);
            navigate("/settings");
          }}
        />
      </div>

      {/* Chat List Sidebar */}
      <div
        className={`${
          isMobileSidebarOpen ? "flex" : "hidden"
        } md:flex w-full md:w-80 flex-shrink-0 z-20`}
      >
        <ChatSidebar
          chatList={chatList}
          setChatList={setChatList}
          allUsers={allUsers}
          onlineUsers={onlineUsers}
          selectedChatId={selectedChat?.id}
          isLoading={isLoadingChats}
          error={chatError}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          showArchived={showArchived}
          setShowArchived={setShowArchived}
          isNewChatOpen={isNewChatOpen}
          setIsNewChatOpen={setIsNewChatOpen}
          newChatGroupMode={newChatGroupMode}
          setNewChatGroupMode={setNewChatGroupMode}
          showStarredModal={showStarredModal}
          setShowStarredModal={setShowStarredModal}
          onSelectChat={handleSelectChat}
          onRefreshChats={() => fetchChats()}
        />
      </div>

      {/* Main Chat Area */}
      <div
        className={`${
          isMobileSidebarOpen ? "hidden md:flex" : "flex"
        } flex-1 min-w-0 relative z-10`}
      >
        <ChatWindow
          chatId={selectedChat?.id || null}
          selectedChat={selectedChat}
          onlineUsers={onlineUsers}
          allUsers={allUsers}
          onBackClick={() => setIsMobileSidebarOpen(true)}
          onAvatarClick={() => {
            if (selectedChat) {
              navigate("/");
              setShowClientProfile(true);
            }
          }}
          onOpenContactInfo={() => {
            if (selectedChat) {
              navigate("/");
              setShowClientProfile(true);
            }
          }}
          onCloseChat={() => {
            setSelectedChat(null);
            setShowClientProfile(false);
            setIsMobileSidebarOpen(true);
          }}
          onMessageSent={handleMessageSent}
          onChatUpdated={handleChatUpdated}
          onChatDeleted={handleChatDeleted}
        />
      </div>

      {/* Right Drawer: ClientProfile */}
      {showClientProfile && selectedChat && (
        <div className="fixed right-0 top-0 h-[100dvh] w-full sm:w-[380px] max-w-full bg-[#111b21] border-l border-gray-700 z-40 shadow-2xl">
          <ClientProfile
            chat={selectedChat}
            isOnline={
              selectedChat.targetUserId
                ? onlineUsers.includes(selectedChat.targetUserId)
                : false
            }
            onClose={() => setShowClientProfile(false)}
            onChatUpdated={handleChatUpdated}
            onChatDeleted={handleChatDeleted}
          />
        </div>
      )}

      {/* Right Drawer: UserProfile */}
      {showUserProfile && location.pathname === "/profile" && (
        <div className="fixed right-0 top-0 h-[100dvh] w-full sm:w-[380px] max-w-full bg-[#111b21] border-l border-gray-700 z-40 shadow-2xl">
          <UserProfile onClose={() => navigate("/")} />
        </div>
      )}

      {/* Right Drawer: SettingsPanel */}
      {showSettings && location.pathname === "/settings" && (
        <div className="fixed right-0 top-0 h-[100dvh] w-full sm:w-[380px] max-w-full bg-[#111b21] border-l border-gray-700 z-40 shadow-2xl">
          <SettingsPanel
            onClose={() => navigate("/")}
            onOpenProfile={() => navigate("/profile")}
          />
        </div>
      )}
    </div>
  );
};

export default ChatApp;
