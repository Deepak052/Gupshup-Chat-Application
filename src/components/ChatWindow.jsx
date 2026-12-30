import { useEffect, useState, useRef } from "react";
import {
  Video,
  Search,
  MoreVertical,
  Plus,
  Send,
  X,
  ArrowLeft,
  Star,
  Trash2,
  Loader2,
} from "lucide-react";
import ChatOptionsModal from "../Pages/Modals/ChatOptionsModal";
import AttachmentMenu from "../Pages/Modals/AttachmentMenu";
import VideoCall from "./VideoCall";
import socket from "../socket";
import api from "../utils/api.js";

const formatMsg = (msg, currentUserId) => ({
  id: msg._id,
  content: msg.content || "",
  attachments: msg.attachments || [],
  isStarred: Array.isArray(msg.isStarredBy)
    ? msg.isStarredBy.some((id) => id?.toString() === currentUserId?.toString())
    : false,
  sender: {
    id: msg.sender?._id || msg.sender,
    name:
      `${msg.sender?.firstName || ""} ${msg.sender?.lastName || ""}`.trim() ||
      msg.sender?.email ||
      "Unknown User",
    avatar:
      msg.sender?.avatar || "https://randomuser.me/api/portraits/lego/2.jpg",
  },
  time: msg.createdAt
    ? new Date(msg.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "",
  type:
    (msg.sender?._id || msg.sender)?.toString() === currentUserId?.toString()
      ? "sent"
      : "received",
});

const ChatWindow = ({
  chatId,
  onAvatarClick,
  onOpenContactInfo,
  onCloseChat,
  onBackClick,
  selectedChat,
  onlineUsers = [],
  allUsers = [],
  onMessageSent,
  onChatUpdated,
  onChatDeleted,
}) => {
  const [newMessage, setNewMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isChatOptionOpen, setIsChatOptionOpen] = useState(false);
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isVideoCallActive, setIsVideoCallActive] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [activeMessageId, setActiveMessageId] = useState(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const currentUserId = localStorage.getItem("userId");

  // Load messages and join room when chat changes
  useEffect(() => {
    let isMounted = true;
    setErrorMsg("");
    setIsTyping(false);
    setSearchTerm("");
    setIsSearching(false);

    if (!chatId) {
      setMessages([]);
      return;
    }

    const fetchMessages = async () => {
      setLoadingMessages(true);
      try {
        const res = await api.get(`/message/${chatId}`);
        if (isMounted && res.data.success) {
          setMessages(res.data.messages.map((m) => formatMsg(m, currentUserId)));
        }
      } catch (err) {
        console.error("Error loading messages", err);
        if (isMounted) {
          setMessages([]);
          setErrorMsg(err.response?.data?.message || "Failed to load messages.");
        }
      } finally {
        if (isMounted) setLoadingMessages(false);
      }
    };

    fetchMessages();
    socket.emit("join chat", chatId);

    return () => {
      isMounted = false;
      socket.emit("leave chat", chatId);
    };
  }, [chatId, currentUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, chatId]);

  // Socket listeners
  useEffect(() => {
    const handleReceiveMessage = ({ chatId: incomingChatId, message }) => {
      if (incomingChatId === chatId && message) {
        const formatted = formatMsg(message, currentUserId);
        setMessages((prev) => {
          if (prev.some((m) => m.id === formatted.id)) return prev;
          return [...prev, formatted];
        });
      }
    };

    const handleMessageDeleted = ({ chatId: incomingChatId, messageId }) => {
      if (incomingChatId === chatId) {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
    };

    const handleTyping = ({ chatId: incomingChatId, userId }) => {
      if (incomingChatId === chatId && userId !== currentUserId) {
        setIsTyping(true);
      }
    };

    const handleStopTyping = ({ chatId: incomingChatId, userId }) => {
      if (incomingChatId === chatId && userId !== currentUserId) {
        setIsTyping(false);
      }
    };

    const handleCallMade = async (data) => {
      let cName = "Unknown Caller";
      try {
        const res = await api.get(`/users/get-user/${data.callerId}`);
        if (res.data.success) {
          const u = res.data.data;
          cName =
            `${u.firstName || ""} ${u.lastName || ""}`.trim() ||
            u.email ||
            "Unknown User";
        }
      } catch (err) {
        console.error("Failed to fetch caller details", err);
      }

      setIncomingCall({
        offer: data.offer,
        socketId: data.socketId,
        callerId: data.callerId,
        chatId: data.chatId,
        callerName: cName,
      });
      setIsVideoCallActive(true);
    };

    socket.on("receive-message", handleReceiveMessage);
    socket.on("message-deleted", handleMessageDeleted);
    socket.on("typing", handleTyping);
    socket.on("stop-typing", handleStopTyping);
    socket.on("call-made", handleCallMade);

    return () => {
      socket.off("receive-message", handleReceiveMessage);
      socket.off("message-deleted", handleMessageDeleted);
      socket.off("typing", handleTyping);
      socket.off("stop-typing", handleStopTyping);
      socket.off("call-made", handleCallMade);
    };
  }, [chatId, currentUserId]);

  const handleTypingChange = (e) => {
    setNewMessage(e.target.value);
    if (!chatId) return;
    socket.emit("typing", { chatId, userId: currentUserId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop-typing", { chatId, userId: currentUserId });
    }, 1500);
  };

  const handleSendMessage = async (contentOverride = null) => {
    const content = contentOverride !== null ? contentOverride : newMessage;
    if (!content.trim() || !chatId || sending) return;

    setSending(true);
    setErrorMsg("");
    socket.emit("stop-typing", { chatId, userId: currentUserId });

    try {
      const res = await api.post("/message", {
        chatId,
        content: content.trim(),
        attachments: [],
      });

      if (res.data.success) {
        const formatted = formatMsg(res.data.message, currentUserId);
        setMessages((prev) => {
          if (prev.some((m) => m.id === formatted.id)) return prev;
          return [...prev, formatted];
        });
        if (contentOverride === null) setNewMessage("");
        onMessageSent?.(chatId, res.data.message);
      }
    } catch (err) {
      console.error("Error sending message:", err);
      setErrorMsg(err.response?.data?.message || "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !chatId) return;

    setUploading(true);
    setErrorMsg("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const uploadRes = await api.post("/upload", formData);
      if (uploadRes.data.success) {
        const fileUrl = uploadRes.data.data.url;
        let fileType = "document";
        if (file.type.startsWith("image/")) fileType = "image";
        else if (file.type.startsWith("video/")) fileType = "video";
        else if (file.type.startsWith("audio/")) fileType = "audio";

        const attachment = {
          url: fileUrl,
          type: fileType,
          name: file.name,
        };

        const res = await api.post("/message", {
          chatId,
          content: "",
          attachments: [attachment],
        });

        if (res.data.success) {
          const formatted = formatMsg(res.data.message, currentUserId);
          setMessages((prev) => {
            if (prev.some((m) => m.id === formatted.id)) return prev;
            return [...prev, formatted];
          });
          onMessageSent?.(chatId, res.data.message);
        }
      }
    } catch (err) {
      console.error("Error uploading file:", err);
      setErrorMsg(err.response?.data?.message || "Failed to upload file.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleToggleStar = async (messageId) => {
    try {
      const res = await api.put(`/message/${messageId}/star`, {});
      if (res.data.success) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, isStarred: res.data.isStarred } : m
          )
        );
      }
    } catch (err) {
      console.error("Error starring message:", err);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      const res = await api.delete(`/message/${messageId}`);
      if (res.data.success) {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
    } catch (err) {
      console.error("Error deleting message:", err);
      setErrorMsg(err.response?.data?.message || "Failed to delete message.");
    }
  };

  const filteredMessages = searchTerm.trim()
    ? messages.filter(
        (msg) =>
          (msg.content || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
          msg.attachments?.some((a) =>
            (a.name || "").toLowerCase().includes(searchTerm.toLowerCase())
          )
      )
    : messages;

  const isTargetOnline =
    selectedChat &&
    !selectedChat.isGroup &&
    selectedChat.targetUserId &&
    onlineUsers.includes(selectedChat.targetUserId);

  const handleVideoCallClick = () => {
    if (!selectedChat || selectedChat.isGroup) {
      setErrorMsg("Video calling is available for 1-to-1 chats only.");
      return;
    }
    setIsVideoCallActive(true);
  };

  const handleAttachmentOption = (option) => {
    setIsAttachmentOpen(false);
    if (option === "Contact") {
      setShowContactPicker(true);
      return;
    }
    if (!fileInputRef.current) return;
    let acceptStr = "*/*";
    let capture = null;
    if (option === "Photos & videos") acceptStr = "image/*,video/*";
    if (option === "Document") acceptStr = ".pdf,.doc,.docx,.xls,.xlsx,.txt,.zip";
    if (option === "Audio") acceptStr = "audio/*";
    if (option === "Camera") {
      acceptStr = "image/*";
      capture = "environment";
    }
    fileInputRef.current.setAttribute("accept", acceptStr);
    if (capture) {
      fileInputRef.current.setAttribute("capture", capture);
    } else {
      fileInputRef.current.removeAttribute("capture");
    }
    fileInputRef.current.click();
  };

  return (
    <div className="flex flex-col flex-1 h-[100dvh] bg-[#0b141a] bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-cover bg-center relative min-w-0">
      {isVideoCallActive && (
        <VideoCall
          chatId={incomingCall ? incomingCall.chatId : chatId}
          targetUserId={
            incomingCall ? incomingCall.callerId : selectedChat?.targetUserId
          }
          callerSocketId={incomingCall?.socketId}
          isReceivingCall={Boolean(incomingCall)}
          callerName={
            incomingCall ? incomingCall.callerName : selectedChat?.name
          }
          offer={incomingCall?.offer}
          onEndCall={() => {
            setIsVideoCallActive(false);
            setIncomingCall(null);
          }}
        />
      )}

      {/* Header */}
      {selectedChat ? (
        <div className="flex items-center justify-between bg-[#202c33] px-3 py-2.5 text-white border-b border-gray-700/60 flex-shrink-0 relative">
          <div className="flex items-center space-x-3 min-w-0">
            <button
              type="button"
              onClick={onBackClick}
              className="md:hidden text-gray-300 hover:text-white"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <img
              src={selectedChat.avatar}
              alt={selectedChat.name}
              className="w-10 h-10 rounded-full cursor-pointer object-cover flex-shrink-0"
              onClick={onAvatarClick}
            />
            <div className="min-w-0 cursor-pointer" onClick={onAvatarClick}>
              <p className="font-semibold text-sm sm:text-base truncate">
                {selectedChat.name}
              </p>
              <p className="text-[11px] text-gray-400 truncate">
                {isTyping
                  ? "typing..."
                  : selectedChat.isGroup
                  ? `${selectedChat.members?.length || 0} members`
                  : isTargetOnline
                  ? "Online"
                  : "Offline"}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3 sm:space-x-4 flex-shrink-0">
            <button
              type="button"
              title="Video call"
              onClick={handleVideoCallClick}
              className="hover:bg-[#2a3942] p-1.5 rounded-full transition"
            >
              <Video className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Search messages"
              onClick={() => setIsSearching((prev) => !prev)}
              className="hover:bg-[#2a3942] p-1.5 rounded-full transition"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Chat options"
              onClick={() => setIsChatOptionOpen((prev) => !prev)}
              className="hover:bg-[#2a3942] p-1.5 rounded-full transition"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
          <ChatOptionsModal
            isOpen={isChatOptionOpen}
            onClose={() => setIsChatOptionOpen(false)}
            chatId={chatId}
            selectedChat={selectedChat}
            onOpenContactInfo={onOpenContactInfo}
            onCloseChat={onCloseChat}
            onClearMessages={() => {
              setMessages([]);
              onChatUpdated?.(chatId, { lastMessage: "" });
            }}
            onChatUpdated={onChatUpdated}
            onChatDeleted={onChatDeleted}
          />
        </div>
      ) : (
        <div className="hidden" />
      )}

      {/* Search Bar */}
      {isSearching && selectedChat && (
        <div className="bg-[#111b21] px-3 py-2 flex items-center gap-2 border-b border-gray-700/60 flex-shrink-0">
          <input
            type="text"
            placeholder="Search messages..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-md text-sm bg-[#2a3942] text-white focus:outline-none"
            autoFocus
          />
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setIsSearching(false);
            }}
            className="text-gray-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Toast */}
      {errorMsg && (
        <div className="bg-red-500/90 text-white text-xs px-4 py-2 flex items-center justify-between flex-shrink-0 preserve-color">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg("")}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
        {chatId ? (
          loadingMessages ? (
            <div className="flex justify-center items-center h-full text-gray-300 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading messages...
            </div>
          ) : filteredMessages.length > 0 ? (
            filteredMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex group ${
                  msg.type === "sent" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  onClick={() =>
                    setActiveMessageId((prev) =>
                      prev === msg.id ? null : msg.id
                    )
                  }
                  className={`max-w-[85%] sm:max-w-[68%] ${
                    msg.type === "sent"
                      ? "bg-[#005c4b] preserve-color"
                      : "bg-[#202c33]"
                  } text-white rounded-lg px-3 py-2 text-xs sm:text-sm relative whitespace-pre-line break-words shadow cursor-pointer sm:cursor-default`}
                >
                  {selectedChat?.isGroup && msg.type === "received" && (
                    <div className="font-semibold text-[11px] text-green-400 mb-0.5">
                      {msg.sender.name}
                    </div>
                  )}

                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mb-1.5 space-y-1">
                      {msg.attachments.map((att, i) => (
                        <div
                          key={i}
                          className="rounded-md overflow-hidden bg-black/20 p-1 max-w-[260px]"
                        >
                          {att.type === "image" ? (
                            <a href={att.url} target="_blank" rel="noreferrer">
                              <img
                                src={att.url}
                                alt={att.name || "image"}
                                className="w-full h-auto max-h-64 object-cover rounded"
                              />
                            </a>
                          ) : att.type === "video" ? (
                            <video
                              src={att.url}
                              controls
                              className="w-full max-h-64 rounded"
                            />
                          ) : att.type === "audio" ? (
                            <audio
                              src={att.url}
                              controls
                              className="w-full max-w-[230px]"
                            />
                          ) : (
                            <a
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 text-blue-300 hover:underline break-all px-2 py-1"
                            >
                              📎 {att.name || "Document"}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <span>{msg.content}</span>

                  <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-gray-300">
                    {msg.isStarred && (
                      <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    )}
                    <span>{msg.time}</span>
                  </div>

                  {/* Hover (desktop) / tap (mobile) actions */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`${
                      activeMessageId === msg.id ? "flex" : "hidden"
                    } group-hover:flex items-center gap-1.5 absolute -top-3.5 ${
                      msg.type === "sent" ? "left-2" : "right-2"
                    } bg-[#111b21] border border-gray-700 rounded-full px-2 py-1 shadow z-10`}
                  >
                    <button
                      type="button"
                      title={msg.isStarred ? "Unstar" : "Star"}
                      onClick={() => handleToggleStar(msg.id)}
                      className="hover:text-yellow-400 text-gray-300"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          msg.isStarred ? "text-yellow-400 fill-yellow-400" : ""
                        }`}
                      />
                    </button>
                    {msg.type === "sent" && (
                      <button
                        type="button"
                        title="Delete message"
                        onClick={() => handleDeleteMessage(msg.id)}
                        className="hover:text-red-400 text-gray-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex justify-center items-center h-full text-gray-400 text-sm">
              {searchTerm
                ? "No messages match your search."
                : "No messages yet. Say hi!"}
            </div>
          )
        ) : (
          <div className="flex flex-col justify-center items-center h-full text-center px-6">
            <div className="bg-[#202c33]/90 rounded-xl p-8 max-w-sm space-y-2 border border-gray-700/60">
              <h2 className="text-2xl font-bold text-green-400">Gupshup</h2>
              <p className="text-sm text-gray-300">
                Select a chat from the sidebar or click the + icon to start a new
                conversation.
              </p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      {chatId && (
        <div className="flex items-center bg-[#202c33] px-3 py-2.5 gap-2 sm:gap-3 relative flex-shrink-0">
          <button
            type="button"
            title="Attach"
            onClick={() => setIsAttachmentOpen((prev) => !prev)}
            className="text-gray-300 hover:text-white p-1.5 rounded-full hover:bg-[#2a3942] transition"
            disabled={uploading}
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin text-green-400" />
            ) : (
              <Plus className="w-5 h-5" />
            )}
          </button>

          <AttachmentMenu
            isOpen={isAttachmentOpen}
            onClose={() => setIsAttachmentOpen(false)}
            onOptionClick={handleAttachmentOption}
          />

          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileUpload}
          />

          <input
            type="text"
            placeholder={uploading ? "Uploading attachment..." : "Type a message"}
            className="flex-1 rounded-full bg-[#2a3942] text-sm text-white px-4 py-2 focus:outline-none focus:ring-1 focus:ring-green-500"
            value={newMessage}
            onChange={handleTypingChange}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            disabled={uploading}
          />

          <button
            type="button"
            title="Send"
            onClick={() => handleSendMessage()}
            disabled={sending || !newMessage.trim()}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white p-2 rounded-full transition preserve-color"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Share Contact Picker */}
      {showContactPicker && (
        <div
          onClick={() => setShowContactPicker(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#202c33] text-white rounded-xl w-full max-w-sm max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl border border-gray-700/60"
          >
            <div className="flex items-center justify-between border-b border-gray-700 px-4 py-3 flex-shrink-0">
              <h3 className="font-semibold text-base">Share Contact</h3>
              <button
                type="button"
                onClick={() => setShowContactPicker(false)}
                className="text-gray-400 hover:text-white p-1 rounded-full hover:bg-[#2a3942]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
              {allUsers.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">
                  No contacts available.
                </p>
              ) : (
                allUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="w-full flex items-center gap-3 p-2.5 hover:bg-[#2a3942] active:bg-[#2a3942] rounded-lg text-left transition"
                    onClick={() => {
                      setShowContactPicker(false);
                      handleSendMessage(
                        `👤 Contact: ${u.name}${u.email ? ` (${u.email})` : ""}`
                      );
                    }}
                  >
                    <img
                      src={u.avatar}
                      alt={u.name}
                      className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{u.name}</p>
                      <p className="text-xs text-gray-400 truncate">
                        {u.email || u.phone || ""}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatWindow;
