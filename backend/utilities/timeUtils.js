const { format } = require("date-fns");
const LoggerFactory = require("../factories/loggerFactory.js");

class TimeUtils {
  static getCurrentTimeInMilliSeconds() {
    return Date.now();
  }

  static getCurrentTimeInSeconds() {
    return Math.floor(Date.now() / 1000.0);
  }

  static getTimeDifferenceInSecondsFromNow(fromInSeconds) {
    return Math.abs(this.getCurrentTimeInSeconds() - fromInSeconds);
  }

  static getTimeInSeconds(timeInMilliseconds) {
    return Math.floor(timeInMilliseconds / 1000.0);
  }

  static isTimeDifferenceLessThanElapsedLimit(
    elapsedLimitInSeconds,
    fromInSeconds
  ) {
    return (
      elapsedLimitInSeconds >
      this.getTimeDifferenceInSecondsFromNow(fromInSeconds)
    );
  }

  static getDateFromTimeStamp(timeStamp, dateFromat) {
    try {
      const date = new Date(timeStamp);
      return format(date, dateFromat);
    } catch (exception) {
      LoggerFactory.getApplicationLogger.error(
        `Failed to format the date ${date} to: ${dateFormat} - exception occured: ${exception}`
      );
    }
  }
}

module.exports = TimeUtils;
