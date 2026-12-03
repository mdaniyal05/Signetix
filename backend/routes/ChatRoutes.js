const express = require("express");
const chatRouter = express.Router();
const ExceptionHelper = require("../exception/ExceptionHelper.js");
const ControllerFactory = require("../factories/controllerFactory.js");

chatRouter.get("/", async (request, response) => {
  return await ExceptionHelper.validate(
    null,
    400,
    `phoneNumber is not provided.`,
    response
  );
});

chatRouter.get(
  "/custom/id/:chatId",
  ControllerFactory.getChatController().getChatHistoryById
);

chatRouter.post(
  "/create",
  ControllerFactory.getChatController().initializeEmptyChat
);

chatRouter.delete(
  "/delete",
  ControllerFactory.getChatController().softDeleteChat
);

chatRouter.post("/pin", ControllerFactory.getChatController().pinChat);

chatRouter.post("/archive", ControllerFactory.getChatController().archiveChat);

chatRouter.get(
  "/:phoneNumber",
  ControllerFactory.getChatController().getChatByPhoneNumber
);

module.exports = chatRouter;
