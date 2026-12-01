import { Router } from "express";
import { frogotPassword, getMyProfile, loginUser, registerUser, resetPassword, updateMyProfile } from "../controller/user.controller.js";
import { authentication, isAdmin } from "../middlewares/authentication.js";
import { getAllCustomers } from "../controller/user.controller.js";


const router = Router()

router.post("/register-user", registerUser)
router.post("/login-user", loginUser)
router.get("/get-my-profile", authentication, getMyProfile)
router.patch("/update-profile", authentication, updateMyProfile)
router.post("/forgot-password", frogotPassword)
router.post("/reset-password", resetPassword)


router.get("/get-all-customers", authentication, isAdmin, getAllCustomers);


export default router




