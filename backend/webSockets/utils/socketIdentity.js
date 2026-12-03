const LoggerFactory = require("../../factories/loggerFactory.js");

function isActingPhoneAuthorized(socket, claimedPhoneNumber) {
  const authPhoneNumber = socket.data?.authPhoneNumber;

  if (authPhoneNumber == null || claimedPhoneNumber == null) {
    return false;
  }

  if (claimedPhoneNumber !== authPhoneNumber) {
    LoggerFactory.getApplicationLogger.error(
      `Rejected socket event: claimed phone ${claimedPhoneNumber} != authenticated ${authPhoneNumber}`
    );
    return false;
  }

  return true;
}

module.exports = { isActingPhoneAuthorized };
