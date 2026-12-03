const LoggerFactory = require("../factories/loggerFactory.js");

class Socket {
  constructor(socket, userSocketMap, callSocketMap) {
    this.socketRegistrationEvent(socket, userSocketMap);
  }

  socketRegistrationEvent(socket, userSocketMap) {
    socket.on("socket-registration", () => {
      const phoneNumber = socket.data?.authPhoneNumber;
      if (phoneNumber == null) return;

      userSocketMap.set(phoneNumber, socket.id);
      LoggerFactory.getApplicationLogger.info(
        `User ${phoneNumber} registered with socket ID: ${socket.id}`
      );
    });
  }
}

module.exports = Socket;
