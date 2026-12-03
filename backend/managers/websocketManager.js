const socketIo = require("socket.io");
const MeetingSocket = require("../webSockets/meetingSocket.js");
const MessageSocket = require("../webSockets/messageSocket.js");
const LoggerFactory = require("../factories/loggerFactory.js");
const Socket = require("../webSockets/socket.js");
const ManagerFactory = require("../factories/managerFactory.js");
const ServiceFactory = require("../factories/serviceFactory.js");

class WebSocketManager {
  constructor(server) {
    const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);

    this.signetixSocketIo = socketIo(server, {
      cors: { origin: allowedOrigins.length > 0 ? allowedOrigins : "*" },
    });

    this.userSocketMap = new Map();
    this.callSocketMap = new Map();
    this.meetingParticipantMap = new Map();
    this.onlineUsers = new Set(); // phone numbers currently connected

    this.signetixSocketIo.use((socket, next) =>
      this.authenticateHandshake(socket, next)
    );

    this.setupSocketEvents(
      this.userSocketMap,
      this.callSocketMap,
      this.meetingParticipantMap
    );
  }

  async authenticateHandshake(socket, next) {
    try {
      const token = this.#extractHandshakeToken(socket);
      if (token == null) {
        return next(new Error("UNAUTHORIZED"));
      }

      const verification =
        await ManagerFactory.getJwtManager().verifyAccessToken(token);

      const userId = verification?.data?.userId;
      if (verification?.exception || userId == null) {
        return next(new Error("UNAUTHORIZED"));
      }

      const user = await ServiceFactory.getUserService.getDocumentById(userId);
      if (user == null) {
        return next(new Error("UNAUTHORIZED"));
      }

      socket.data.userId = userId.toString();
      socket.data.authPhoneNumber = user.phoneNumber;

      return next();
    } catch (exception) {
      LoggerFactory.getApplicationLogger.error(
        `Socket handshake auth failed: ${exception.message}`
      );
      return next(new Error("UNAUTHORIZED"));
    }
  }

  #extractHandshakeToken(socket) {
    const authToken = socket.handshake?.auth?.token;
    if (authToken) return authToken.replace(/^Bearer\s+/i, "");

    const header = socket.handshake?.headers?.authorization;
    if (header) return header.replace(/^Bearer\s+/i, "");

    return null;
  }

  setupSocketEvents(userSocketMap, callSocketMap, meetingParticipantMap) {
    this.signetixSocketIo.on("connection", (socket) => {
      this.socket = new Socket(socket, userSocketMap);
      this.messageSocket = new MessageSocket(socket, userSocketMap);
      this.meetingSocket = new MeetingSocket(
        socket,
        userSocketMap,
        callSocketMap,
        meetingParticipantMap
      );

      this.presenceEvents(socket);

      //global disconnect event
      this.socketDisconnectEvent(
        socket,
        userSocketMap,
        callSocketMap,
        meetingParticipantMap
      );
    });
  }

  presenceEvents(socket) {
    socket.on("socket-registration", () => {
      const phoneNumber = socket.data?.authPhoneNumber;
      if (phoneNumber == null) return;

      socket.data.userPhoneNumber = phoneNumber;
      this.onlineUsers.add(phoneNumber);

      socket.emit("presence-state", { online: [...this.onlineUsers] });
      socket.broadcast.emit("presence-update", { phoneNumber, online: true });
    });

    socket.on("presence-request", () => {
      socket.emit("presence-state", { online: [...this.onlineUsers] });
    });
  }

  socketDisconnectEvent(
    socket,
    userSocketMap,
    callSocketMap,
    meetingParticipantMap
  ) {
    socket.on("disconnect", () => {
      const disconnectedUserSocketId = socket.id;
      LoggerFactory.getApplicationLogger.info(
        `Socket with id ${disconnectedUserSocketId} disconnected`
      );

      this.meetingSocket.participantDisconnectEvent(
        this.signetixSocketIo,
        disconnectedUserSocketId,
        userSocketMap,
        callSocketMap,
        meetingParticipantMap
      );

      // Mark the user offline and tell everyone else.
      const phoneNumber = socket.data?.userPhoneNumber;
      if (phoneNumber != null) {
        this.onlineUsers.delete(phoneNumber);
        userSocketMap.delete(phoneNumber);
        socket.broadcast.emit("presence-update", {
          phoneNumber,
          online: false,
        });
      }
    });
  }
}

module.exports = WebSocketManager;
