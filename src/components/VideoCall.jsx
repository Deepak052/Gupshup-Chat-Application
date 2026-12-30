import { useEffect, useRef, useState, useCallback } from "react";
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff } from "lucide-react";
import socket from "../socket";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ],
};

const VideoCall = ({
  chatId,
  targetUserId,
  callerSocketId,
  isReceivingCall,
  callerName,
  offer,
  onEndCall,
}) => {
  const [stream, setStream] = useState(null);
  const [callAccepted, setCallAccepted] = useState(false);
  const [callEnded, setCallEnded] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [remoteStream, setRemoteStream] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [mediaError, setMediaError] = useState("");

  const connectionRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const intervalRef = useRef(null);
  const hasEndedRef = useRef(false);

  const stopRinging = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  }, []);

  const cleanupMediaAndPeer = useCallback(() => {
    stopRinging();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (connectionRef.current) {
      connectionRef.current.close();
      connectionRef.current = null;
    }
  }, [stopRinging]);

  const finishCall = useCallback(
    (emitEnd = false, emitReject = false) => {
      if (hasEndedRef.current) return;
      hasEndedRef.current = true;
      setCallEnded(true);
      const target = isReceivingCall ? callerSocketId : targetUserId;
      if (emitReject && target) {
        socket.emit("call-rejected", { to: target });
      } else if (emitEnd && target) {
        socket.emit("end-call", { to: target });
      }
      cleanupMediaAndPeer();
      onEndCall();
    },
    [isReceivingCall, callerSocketId, targetUserId, cleanupMediaAndPeer, onEndCall]
  );

  const startRinging = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const playTone = () => {
        const ctx = audioContextRef.current;
        if (!ctx || ctx.state === "closed") return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(480, ctx.currentTime + 0.1);

        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.2);
      };

      playTone();
      intervalRef.current = setInterval(playTone, 3000);
    } catch {
      // Ignore autoplay errors
    }
  }, []);

  useEffect(() => {
    let active = true;

    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((currentStream) => {
        if (!active) {
          currentStream.getTracks().forEach((track) => track.stop());
          return;
        }
        setStream(currentStream);
        streamRef.current = currentStream;
      })
      .catch((err) => {
        console.error("Failed to get local stream", err);
        if (active) {
          setMediaError("Camera/microphone access denied or unavailable.");
        }
      });

    const handleCallEnded = () => {
      setStatusMessage("Call ended");
      finishCall(false);
    };

    const handleCallRejected = () => {
      stopRinging();
      setStatusMessage(`${callerName || "User"} declined the call.`);
      setTimeout(() => finishCall(false), 1200);
    };

    const handleUserOffline = () => {
      stopRinging();
      setStatusMessage(`${callerName || "User"} is currently offline.`);
      setTimeout(() => finishCall(false), 1500);
    };

    const handleAnswerMade = async (data) => {
      stopRinging();
      setCallAccepted(true);
      setStatusMessage("");
      if (connectionRef.current && data?.answer) {
        try {
          await connectionRef.current.setRemoteDescription(
            new RTCSessionDescription(data.answer)
          );
        } catch (err) {
          console.error("Error setting remote description:", err);
        }
      }
    };

    const handleIceCandidate = (data) => {
      if (connectionRef.current && data?.candidate) {
        connectionRef.current
          .addIceCandidate(new RTCIceCandidate(data.candidate))
          .catch((e) => console.error("Error adding ICE candidate:", e));
      }
    };

    socket.on("call-ended", handleCallEnded);
    socket.on("call-rejected", handleCallRejected);
    socket.on("user-offline", handleUserOffline);
    socket.on("answer-made", handleAnswerMade);
    socket.on("ice-candidate-received", handleIceCandidate);

    if (isReceivingCall) {
      startRinging();
    }

    const handleBeforeUnload = () => {
      const target = isReceivingCall ? callerSocketId : targetUserId;
      if (target) {
        socket.emit("end-call", { to: target });
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      active = false;
      window.removeEventListener("beforeunload", handleBeforeUnload);
      socket.off("call-ended", handleCallEnded);
      socket.off("call-rejected", handleCallRejected);
      socket.off("user-offline", handleUserOffline);
      socket.off("answer-made", handleAnswerMade);
      socket.off("ice-candidate-received", handleIceCandidate);
      cleanupMediaAndPeer();
    };
  }, [
    isReceivingCall,
    callerName,
    callerSocketId,
    targetUserId,
    startRinging,
    stopRinging,
    finishCall,
    cleanupMediaAndPeer,
  ]);

  const createPeerConnection = (iceTarget) => {
    const peerConnection = new RTCPeerConnection(ICE_SERVERS);
    connectionRef.current = peerConnection;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        peerConnection.addTrack(track, streamRef.current);
      });
    }

    peerConnection.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
    };

    peerConnection.oniceconnectionstatechange = () => {
      if (
        peerConnection.iceConnectionState === "disconnected" ||
        peerConnection.iceConnectionState === "failed" ||
        peerConnection.iceConnectionState === "closed"
      ) {
        finishCall(false);
      }
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate && iceTarget) {
        socket.emit("ice-candidate", {
          to: iceTarget,
          candidate: event.candidate,
        });
      }
    };

    return peerConnection;
  };

  const answerCall = async () => {
    stopRinging();
    setCallAccepted(true);
    try {
      const peerConnection = createPeerConnection(callerSocketId);
      if (offer) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        socket.emit("make-answer", {
          answer,
          to: callerSocketId,
        });
      }
    } catch (err) {
      console.error("Failed to answer call:", err);
      setStatusMessage("Failed to connect call.");
    }
  };

  const callUser = async () => {
    if (!targetUserId) {
      setStatusMessage("Unable to reach user.");
      return;
    }
    setIsCalling(true);
    setStatusMessage("");
    startRinging();

    try {
      const peerConnection = createPeerConnection(targetUserId);
      const newOffer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(newOffer);

      socket.emit("call-user", {
        userToCall: targetUserId,
        offer: newOffer,
        chatId,
        callerId: localStorage.getItem("userId"),
      });
    } catch (err) {
      console.error("Failed to initiate call:", err);
      stopRinging();
      setIsCalling(false);
      setStatusMessage("Failed to start call.");
    }
  };

  const leaveCall = () => {
    if (isReceivingCall && !callAccepted) {
      finishCall(false, true);
    } else {
      finishCall(true, false);
    }
  };

  const toggleAudio = () => {
    if (streamRef.current) {
      const newState = !isAudioMuted;
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !newState;
      });
      setIsAudioMuted(newState);
    }
  };

  const toggleVideo = () => {
    if (streamRef.current) {
      const newState = !isVideoMuted;
      streamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !newState;
      });
      setIsVideoMuted(newState);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#111b21] flex flex-col h-[100dvh] w-screen overflow-hidden">
      {/* Video Area */}
      <div className="relative flex-1 w-full bg-black overflow-hidden flex items-center justify-center">
        {callAccepted && !callEnded ? (
          <video
            playsInline
            ref={(node) => {
              if (node && remoteStream) {
                node.srcObject = remoteStream;
              }
            }}
            autoPlay
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-white px-4 text-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden border-4 border-green-500 shadow-lg shadow-green-500/20 mb-6">
              <span className="text-3xl sm:text-4xl">📞</span>
            </div>

            <h2 className="text-xl sm:text-3xl font-light tracking-wide mb-3">
              {statusMessage
                ? statusMessage
                : isReceivingCall
                ? `Incoming Call from ${callerName || "Unknown"}...`
                : isCalling
                ? `Calling ${callerName || ""}...`
                : `Ready to call ${callerName || "User"}?`}
            </h2>

            {mediaError && (
              <p className="text-xs sm:text-sm text-yellow-400 mb-6 max-w-md">
                {mediaError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
              {isReceivingCall && !callAccepted && (
                <button
                  onClick={answerCall}
                  className="bg-green-500 hover:bg-green-600 px-6 sm:px-8 py-3 sm:py-4 rounded-full flex items-center shadow-lg transform transition hover:scale-105 active:scale-95"
                >
                  <Phone className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  <span className="font-semibold text-base sm:text-lg">Answer</span>
                </button>
              )}

              {!isReceivingCall && !callAccepted && !isCalling && (
                <button
                  onClick={callUser}
                  className="bg-blue-500 hover:bg-blue-600 px-6 sm:px-8 py-3 sm:py-4 rounded-full flex items-center shadow-lg transform transition hover:scale-105 active:scale-95"
                >
                  <Phone className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  <span className="font-semibold text-base sm:text-lg">Start Call</span>
                </button>
              )}

              {!callAccepted && (
                <button
                  onClick={leaveCall}
                  className="bg-red-500 hover:bg-red-600 px-6 sm:px-8 py-3 sm:py-4 rounded-full flex items-center shadow-lg transform transition hover:scale-105 active:scale-95"
                >
                  <PhoneOff className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  <span className="font-semibold text-base sm:text-lg">
                    {isReceivingCall ? "Decline" : "Cancel"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Local Video PIP */}
        {stream && (
          <div className="absolute bottom-4 right-4 w-28 sm:w-40 aspect-[3/4] bg-gray-800 rounded-lg overflow-hidden shadow-2xl border border-gray-600 z-10">
            <video
              playsInline
              muted
              ref={(node) => {
                if (node && stream) {
                  node.srcObject = stream;
                }
              }}
              autoPlay
              className="w-full h-full object-cover transform scale-x-[-1]"
            />
            <div className="absolute bottom-1 left-1 bg-black/60 px-1.5 py-0.5 rounded text-[10px] text-white">
              You
            </div>
          </div>
        )}
      </div>

      {/* Controls Area */}
      <div className="h-20 sm:h-24 w-full bg-[#202c33] flex items-center justify-center space-x-6 sm:space-x-8 px-4 flex-shrink-0 z-20">
        <button
          onClick={toggleAudio}
          className={`p-3 sm:p-4 rounded-full transition-colors ${
            isAudioMuted
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-gray-700 hover:bg-gray-600 text-white"
          }`}
          title={isAudioMuted ? "Unmute Audio" : "Mute Audio"}
        >
          {isAudioMuted ? (
            <MicOff className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : (
            <Mic className="w-5 h-5 sm:w-6 sm:h-6" />
          )}
        </button>

        {callAccepted && (
          <button
            onClick={leaveCall}
            className="p-3 sm:p-4 rounded-full bg-red-500 hover:bg-red-600 text-white transform transition hover:scale-105 active:scale-95 shadow-lg shadow-red-500/20"
            title="End Call"
          >
            <PhoneOff className="w-6 h-6 sm:w-8 sm:h-8" />
          </button>
        )}

        <button
          onClick={toggleVideo}
          className={`p-3 sm:p-4 rounded-full transition-colors ${
            isVideoMuted
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-gray-700 hover:bg-gray-600 text-white"
          }`}
          title={isVideoMuted ? "Enable Video" : "Disable Video"}
        >
          {isVideoMuted ? (
            <VideoOff className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : (
            <Video className="w-5 h-5 sm:w-6 sm:h-6" />
          )}
        </button>
      </div>
    </div>
  );
};

export default VideoCall;
