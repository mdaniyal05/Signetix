const express = require("express");
const userRouter = express.Router();
const ControllerFactory = require("../factories/controllerFactory.js");

userRouter.post("/block", ControllerFactory.getUserController().toggleBlock);

userRouter.get(
  "/blocked/:phoneNumber",
  ControllerFactory.getUserController().getBlockedUsers
);

userRouter.get(
  "/phone/:phoneNumber",
  ControllerFactory.getUserController().getUserByPhoneNumber
);

userRouter.put("/update/", ControllerFactory.getUserController().updateUser);

module.exports = userRouter;
